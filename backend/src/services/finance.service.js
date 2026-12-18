import { BankAccountStatus, CommissionScope, CommissionStatus, EventStatus, LedgerEntryType, OrderStatus, OrganizerMemberRole, PayoutStatus, RefundStatus, } from '@prisma/client';
import { customAlphabet } from 'nanoid';
import { prisma } from '../lib/prisma.js';
import { FALLBACK_COMMISSION_RATE_BPS, buildSettlement, } from '../modules/finance/settlement.js';
import { requireOrganizerMembership } from '../modules/organizers/access.js';
import { AppError } from '../utils/app-error.js';
const FINANCE_ROLES = [
    OrganizerMemberRole.OWNER,
    OrganizerMemberRole.MANAGER,
    OrganizerMemberRole.FINANCE,
];
const OPEN_REFUND_STATUSES = [
    RefundStatus.REQUESTED,
    RefundStatus.APPROVED,
    RefundStatus.PROCESSING,
];
const CLOSED_PAYOUT_STATUSES = [PayoutStatus.REJECTED, PayoutStatus.FAILED];
const PAYABLE_PAYOUT_STATUSES = [PayoutStatus.REQUESTED, PayoutStatus.UNDER_REVIEW];
const HELD_PAYOUT_STATUSES = [
    PayoutStatus.REQUESTED,
    PayoutStatus.UNDER_REVIEW,
    PayoutStatus.APPROVED,
    PayoutStatus.PROCESSING,
];
const createPayoutCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);
const buildPayoutCode = () => {
    const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    return `PO-${date}-${createPayoutCode()}`;
};
const sumLedger = async (client, where) => {
    const grouped = await client.financialLedgerEntry.groupBy({
        by: ['entryType'],
        where,
        _sum: { amount: true },
    });
    const totals = Object.fromEntries(grouped.map((row) => [row.entryType, row._sum.amount ?? 0]));
    const balance = grouped.reduce((sum, row) => sum + (row._sum.amount ?? 0), 0);
    return { totals, balance };
};
const eventFinance = async (client, eventId) => {
    const { totals, balance } = await sumLedger(client, { eventId });
    return {
        grossSales: totals[LedgerEntryType.SALE] ?? 0,
        commissionTotal: -(totals[LedgerEntryType.COMMISSION] ?? 0),
        gatewayFeeTotal: -(totals[LedgerEntryType.GATEWAY_FEE] ?? 0),
        refundTotal: -(totals[LedgerEntryType.REFUND] ?? 0),
        balance,
    };
};
const heldPayoutAmount = async (client, where) => {
    const result = await client.payout.aggregate({
        where: { ...where, status: { in: HELD_PAYOUT_STATUSES } },
        _sum: { netAmount: true },
    });
    return result._sum.netAmount ?? 0;
};
const resolveCommissionRateBps = async (tx, eventId) => {
    const event = await tx.event.findUnique({
        where: { id: eventId },
        select: { commissionRateBps: true },
    });
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event untuk order ini tidak ditemukan', 404);
    }
    if (event.commissionRateBps > 0) {
        return event.commissionRateBps;
    }
    const now = new Date();
    const rule = await tx.commissionRule.findFirst({
        where: {
            scope: CommissionScope.GLOBAL,
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: { effectiveFrom: 'desc' },
        select: { rateBps: true },
    });
    return rule?.rateBps ?? FALLBACK_COMMISSION_RATE_BPS;
};
const buildLedgerEntries = (order, settlement) => {
    const entries = [];
    if (settlement.saleBaseAmount > 0) {
        entries.push({
            entryType: LedgerEntryType.SALE,
            amount: settlement.saleBaseAmount,
            description: `Penjualan tiket order ${order.orderCode}`,
        });
    }
    if (settlement.commissionAmount > 0) {
        entries.push({
            entryType: LedgerEntryType.COMMISSION,
            amount: -settlement.commissionAmount,
            description: `Komisi platform ${settlement.rateBps} bps order ${order.orderCode}`,
        });
    }
    if (settlement.gatewayFeeAmount > 0) {
        entries.push({
            entryType: LedgerEntryType.GATEWAY_FEE,
            amount: -settlement.gatewayFeeAmount,
            description: `Biaya gateway order ${order.orderCode}`,
        });
    }
    return entries.map((entry) => ({
        ...entry,
        organizerId: order.organizerId,
        eventId: order.eventId,
        orderId: order.id,
        currency: 'IDR',
    }));
};
const preparePayout = async (tx, eventId, organizerId) => {
    const event = await tx.event.findUnique({
        where: { id: eventId },
        select: { id: true, title: true, status: true, organizerId: true },
    });
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
    }
    if (event.organizerId !== organizerId) {
        throw new AppError('ORGANIZER_FORBIDDEN', 'Event ini bukan milik organizer Anda', 403);
    }
    if (event.status !== EventStatus.FINISHED) {
        throw new AppError('EVENT_NOT_FINISHED', 'Pencairan hanya untuk event yang sudah selesai', 409);
    }
    const pendingOrders = await tx.order.count({
        where: { eventId, status: OrderStatus.PENDING },
    });
    if (pendingOrders > 0) {
        throw new AppError('PAYOUT_PENDING_ORDERS', 'Masih ada order yang belum lunas pada event ini', 409);
    }
    const openRefunds = await tx.refund.count({
        where: { eventId, status: { in: OPEN_REFUND_STATUSES } },
    });
    if (openRefunds > 0) {
        throw new AppError('PAYOUT_OPEN_REFUND', 'Masih ada refund yang belum selesai pada event ini', 409);
    }
    const activePayout = await tx.payout.findFirst({
        where: { eventId, status: { notIn: CLOSED_PAYOUT_STATUSES } },
        select: { id: true },
    });
    if (activePayout) {
        throw new AppError('PAYOUT_ALREADY_EXISTS', 'Event ini sudah memiliki pencairan aktif', 409);
    }
    const bankAccount = await tx.organizerBankAccount.findFirst({
        where: { organizerId, isPrimary: true, status: BankAccountStatus.VERIFIED },
        select: { id: true },
    });
    if (!bankAccount) {
        throw new AppError('PRIMARY_BANK_REQUIRED', 'Rekening utama belum terverifikasi admin', 409);
    }
    const orders = await tx.order.findMany({
        where: {
            eventId,
            status: OrderStatus.PAID,
            organizerNetAmount: { gt: 0 },
            payoutAllocation: { is: null },
        },
        select: { id: true, organizerNetAmount: true },
        orderBy: { paidAt: 'asc' },
    });
    const netAmount = orders.reduce((sum, order) => sum + order.organizerNetAmount, 0);
    if (netAmount <= 0) {
        throw new AppError('PAYOUT_NOTHING_TO_PAY', 'Belum ada dana yang bisa dicairkan untuk event ini', 409);
    }
    const finance = await eventFinance(tx, eventId);
    if (finance.balance < netAmount) {
        throw new AppError('PAYOUT_BALANCE_MISMATCH', 'Saldo ledger lebih kecil dari total hak EO yang belum dicairkan', 409);
    }
    return { event, bankAccount, orders, netAmount, finance };
};
const payoutInclude = {
    event: { select: { id: true, title: true, status: true, startAt: true, endAt: true } },
    organizer: { select: { id: true, name: true, slug: true } },
    bankAccount: {
        select: {
            id: true,
            bankCode: true,
            bankName: true,
            accountNumber: true,
            accountHolderName: true,
            status: true,
        },
    },
};
const withTransferProofAvailability = (payout) => {
    if (!payout) {
        return payout;
    }
    const { transferProofFilename, ...publicPayout } = payout;
    return {
        ...publicPayout,
        hasTransferProof: Boolean(transferProofFilename),
    };
};
export const financeService = {
    async recordOrderSettlement(tx, order, options = {}) {
        const existing = await tx.commissionTransaction.findUnique({
            where: { orderId: order.id },
            select: { id: true },
        });
        if (existing) {
            return null;
        }
        const rateBps = await resolveCommissionRateBps(tx, order.eventId);
        const settlement = buildSettlement({
            subtotal: order.subtotal,
            discountAmount: order.discountAmount,
            rateBps,
            gatewayFeeAmount: options.gatewayFeeAmount ?? 0,
        });
        await tx.commissionTransaction.create({
            data: {
                orderId: order.id,
                eventId: order.eventId,
                organizerId: order.organizerId,
                baseAmount: settlement.commissionBaseAmount,
                rateBps: settlement.rateBps,
                amount: settlement.commissionAmount,
                status: CommissionStatus.ACCRUED,
            },
        });
        const entries = buildLedgerEntries(order, settlement);
        if (entries.length > 0) {
            await tx.financialLedgerEntry.createMany({ data: entries });
        }
        await tx.order.update({
            where: { id: order.id },
            data: {
                commissionAmount: settlement.commissionAmount,
                commissionRateBps: settlement.rateBps,
                gatewayFeeAmount: settlement.gatewayFeeAmount,
                organizerNetAmount: settlement.organizerNetAmount,
            },
        });
        return settlement;
    },
    async getOrganizerSummary(actor, query = {}) {
        const membership = await requireOrganizerMembership(actor, FINANCE_ROLES);
        const organizerId = membership.organizerId;
        let event = null;
        if (query.eventId) {
            const owned = await prisma.event.findFirst({
                where: { id: query.eventId, organizerId, deletedAt: null },
                select: { id: true, title: true, status: true, startAt: true, endAt: true },
            });
            if (!owned) {
                throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
            }
            const finance = await eventFinance(prisma, owned.id);
            const [heldBalance, activePayout] = await Promise.all([
                heldPayoutAmount(prisma, { organizerId, eventId: owned.id }),
                prisma.payout.findFirst({
                    where: { eventId: owned.id, status: { in: HELD_PAYOUT_STATUSES } },
                    select: {
                        id: true,
                        payoutCode: true,
                        status: true,
                        netAmount: true,
                        createdAt: true,
                    },
                }),
            ]);
            event = {
                ...owned,
                ...finance,
                heldBalance,
                availableBalance: Math.max(finance.balance - heldBalance, 0),
                activePayout,
            };
        }
        const where = {
            organizerId,
            ...(query.eventId ? { eventId: query.eventId } : {}),
        };
        const [grouped, entries, organizer, heldBalance] = await Promise.all([
            prisma.financialLedgerEntry.groupBy({
                by: ['entryType'],
                where,
                _sum: { amount: true },
            }),
            prisma.financialLedgerEntry.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: 20,
                select: {
                    id: true,
                    entryType: true,
                    amount: true,
                    description: true,
                    createdAt: true,
                    eventId: true,
                    orderId: true,
                    order: { select: { orderCode: true } },
                },
            }),
            prisma.organizer.findUnique({
                where: { id: organizerId },
                select: { id: true, name: true, status: true },
            }),
            heldPayoutAmount(prisma, {
                organizerId,
                ...(query.eventId ? { eventId: query.eventId } : {}),
            }),
        ]);
        const totals = Object.fromEntries(grouped.map((row) => [row.entryType, row._sum.amount ?? 0]));
        const balance = grouped.reduce((sum, row) => sum + (row._sum.amount ?? 0), 0);
        return {
            organizer,
            balance,
            heldBalance,
            availableBalance: Math.max(balance - heldBalance, 0),
            totals,
            entries,
            ...(event ? { event } : {}),
        };
    },
    async getAdminPayoutSummary() {
        const grouped = await prisma.payout.groupBy({
            by: ['status'],
            where: { status: { in: HELD_PAYOUT_STATUSES } },
            _count: { _all: true },
            _sum: { netAmount: true },
        });
        const totals = Object.fromEntries(grouped.map((row) => [
            row.status,
            {
                count: row._count._all,
                amount: row._sum.netAmount ?? 0,
            },
        ]));
        const heldAmount = Object.values(totals).reduce((sum, row) => sum + row.amount, 0);
        const heldCount = Object.values(totals).reduce((sum, row) => sum + row.count, 0);
        const pending = [PayoutStatus.REQUESTED, PayoutStatus.UNDER_REVIEW]
            .map((status) => totals[status] ?? { count: 0, amount: 0 });
        return {
            heldAmount,
            heldCount,
            pendingAmount: pending.reduce((sum, row) => sum + row.amount, 0),
            pendingCount: pending.reduce((sum, row) => sum + row.count, 0),
        };
    },
    async listOrganizerPayouts(actor) {
        const membership = await requireOrganizerMembership(actor, FINANCE_ROLES);
        const items = await prisma.payout.findMany({
            where: { organizerId: membership.organizerId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: {
                id: true,
                payoutCode: true,
                status: true,
                grossSales: true,
                commissionTotal: true,
                gatewayFeeTotal: true,
                refundTotal: true,
                netAmount: true,
                createdAt: true,
                approvedAt: true,
                processedAt: true,
                providerRef: true,
                transferProofFilename: true,
                notes: true,
                event: { select: { id: true, title: true, status: true } },
                bankAccount: {
                    select: { bankCode: true, bankName: true, accountNumber: true },
                },
            },
        });
        return { items: items.map(withTransferProofAvailability) };
    },
    async getOrganizerPayoutProof(actor, payoutId) {
        const membership = await requireOrganizerMembership(actor, FINANCE_ROLES);
        const payout = await prisma.payout.findFirst({
            where: { id: payoutId, organizerId: membership.organizerId },
            select: { transferProofFilename: true },
        });
        if (!payout?.transferProofFilename) {
            throw new AppError('PAYOUT_PROOF_NOT_FOUND', 'Bukti transfer tidak ditemukan', 404);
        }
        return payout.transferProofFilename;
    },
    async requestPayout(actor, input) {
        const membership = await requireOrganizerMembership(actor, FINANCE_ROLES);
        const organizerId = membership.organizerId;
        try {
            return await prisma.$transaction(async (tx) => {
                const prepared = await preparePayout(tx, input.eventId, organizerId);
                const payout = await tx.payout.create({
                    data: {
                        payoutCode: buildPayoutCode(),
                        organizerId,
                        eventId: prepared.event.id,
                        bankAccountId: prepared.bankAccount.id,
                        grossSales: prepared.finance.grossSales,
                        commissionTotal: prepared.finance.commissionTotal,
                        gatewayFeeTotal: prepared.finance.gatewayFeeTotal,
                        refundTotal: prepared.finance.refundTotal,
                        netAmount: prepared.netAmount,
                        status: PayoutStatus.REQUESTED,
                        requestedById: actor.id,
                        notes: input.notes ?? null,
                    },
                });
                await tx.payoutAllocation.createMany({
                    data: prepared.orders.map((order) => ({
                        payoutId: payout.id,
                        orderId: order.id,
                        amount: order.organizerNetAmount,
                    })),
                });
                await tx.auditLog.create({
                    data: {
                        actorId: actor.id,
                        action: 'PAYOUT_REQUESTED',
                        entity: 'payout',
                        entityId: payout.id,
                        metadata: {
                            payoutCode: payout.payoutCode,
                            eventId: prepared.event.id,
                            netAmount: prepared.netAmount,
                        },
                    },
                });
                return withTransferProofAvailability(await tx.payout.findUnique({
                    where: { id: payout.id },
                    include: payoutInclude,
                }));
            });
        }
        catch (error) {
            if (error?.code === 'P2002') {
                throw new AppError('PAYOUT_ALREADY_EXISTS', 'Event ini sudah memiliki pencairan aktif', 409);
            }
            throw error;
        }
    },
    async adminListPayouts(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.organizerId ? { organizerId: input.organizerId } : {}),
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.q
                ? { payoutCode: { contains: input.q, mode: 'insensitive' } }
                : {}),
        };
        const [items, total] = await Promise.all([
            prisma.payout.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    payoutCode: true,
                    status: true,
                    netAmount: true,
                    grossSales: true,
                    commissionTotal: true,
                    gatewayFeeTotal: true,
                    refundTotal: true,
                    createdAt: true,
                    approvedAt: true,
                    processedAt: true,
                    providerRef: true,
                    transferProofFilename: true,
                    event: { select: { id: true, title: true, status: true } },
                    organizer: { select: { id: true, name: true, slug: true } },
                    _count: { select: { allocations: true } },
                },
            }),
            prisma.payout.count({ where }),
        ]);
        return {
            items: items.map(withTransferProofAvailability),
            pagination: {
                page: input.page,
                limit: input.limit,
                total,
                totalPages: Math.ceil(total / input.limit),
            },
        };
    },
    async adminGetPayout(payoutId) {
        const payout = await prisma.payout.findUnique({
            where: { id: payoutId },
            include: {
                ...payoutInclude,
                requestedBy: { select: { id: true, name: true, email: true } },
                approvedBy: { select: { id: true, name: true, email: true } },
                allocations: {
                    orderBy: { createdAt: 'asc' },
                    select: {
                        id: true,
                        amount: true,
                        order: {
                            select: {
                                id: true,
                                orderCode: true,
                                buyerName: true,
                                totalAmount: true,
                                organizerNetAmount: true,
                            },
                        },
                    },
                },
            },
        });
        if (!payout) {
            throw new AppError('PAYOUT_NOT_FOUND', 'Pencairan tidak ditemukan', 404);
        }
        return withTransferProofAvailability(payout);
    },
    async getAdminPayoutProof(payoutId) {
        const payout = await prisma.payout.findUnique({
            where: { id: payoutId },
            select: { transferProofFilename: true },
        });
        if (!payout?.transferProofFilename) {
            throw new AppError('PAYOUT_PROOF_NOT_FOUND', 'Bukti transfer tidak ditemukan', 404);
        }
        return payout.transferProofFilename;
    },
    async approvePayout(actor, payoutId) {
        return prisma.$transaction(async (tx) => {
            const payout = await tx.payout.findUnique({
                where: { id: payoutId },
                select: {
                    id: true,
                    status: true,
                    eventId: true,
                    netAmount: true,
                    payoutCode: true,
                },
            });
            if (!payout) {
                throw new AppError('PAYOUT_NOT_FOUND', 'Pencairan tidak ditemukan', 404);
            }
            if (!PAYABLE_PAYOUT_STATUSES.includes(payout.status)) {
                throw new AppError('INVALID_PAYOUT_TRANSITION', `Pencairan berstatus ${payout.status} tidak dapat disetujui`, 409);
            }
            const finance = await eventFinance(tx, payout.eventId);
            if (finance.balance < payout.netAmount) {
                throw new AppError('PAYOUT_BALANCE_MISMATCH', 'Saldo ledger tidak lagi mencukupi untuk pencairan ini', 409);
            }
            const result = await tx.payout.updateMany({
                where: { id: payoutId, status: payout.status },
                data: {
                    status: PayoutStatus.APPROVED,
                    approvedAt: new Date(),
                    approvedById: actor.id,
                },
            });
            if (result.count !== 1) {
                throw new AppError('PAYOUT_CHANGED', 'Pencairan berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'PAYOUT_APPROVED',
                    entity: 'payout',
                    entityId: payoutId,
                    metadata: { payoutCode: payout.payoutCode, netAmount: payout.netAmount },
                },
            });
            return withTransferProofAvailability(await tx.payout.findUnique({ where: { id: payoutId }, include: payoutInclude }));
        });
    },
    async rejectPayout(actor, payoutId, reason) {
        return prisma.$transaction(async (tx) => {
            const payout = await tx.payout.findUnique({
                where: { id: payoutId },
                select: { id: true, status: true, payoutCode: true },
            });
            if (!payout) {
                throw new AppError('PAYOUT_NOT_FOUND', 'Pencairan tidak ditemukan', 404);
            }
            if (!PAYABLE_PAYOUT_STATUSES.includes(payout.status)) {
                throw new AppError('INVALID_PAYOUT_TRANSITION', `Pencairan berstatus ${payout.status} tidak dapat ditolak`, 409);
            }
            const result = await tx.payout.updateMany({
                where: { id: payoutId, status: payout.status },
                data: {
                    status: PayoutStatus.REJECTED,
                    notes: reason,
                },
            });
            if (result.count !== 1) {
                throw new AppError('PAYOUT_CHANGED', 'Pencairan berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            const released = await tx.payoutAllocation.deleteMany({
                where: { payoutId },
            });
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'PAYOUT_REJECTED',
                    entity: 'payout',
                    entityId: payoutId,
                    metadata: {
                        payoutCode: payout.payoutCode,
                        reason,
                        allocationsReleased: released.count,
                    },
                },
            });
            return withTransferProofAvailability(await tx.payout.findUnique({ where: { id: payoutId }, include: payoutInclude }));
        });
    },
    async markPayoutPaid(actor, payoutId, input) {
        if (!input.transferProofFilename) {
            throw new AppError('PAYOUT_PROOF_REQUIRED', 'Foto bukti transfer wajib diunggah sebelum pencairan ditandai lunas', 400);
        }
        return prisma.$transaction(async (tx) => {
            const payout = await tx.payout.findUnique({
                where: { id: payoutId },
                select: {
                    id: true,
                    status: true,
                    eventId: true,
                    organizerId: true,
                    netAmount: true,
                    payoutCode: true,
                },
            });
            if (!payout) {
                throw new AppError('PAYOUT_NOT_FOUND', 'Pencairan tidak ditemukan', 404);
            }
            if (payout.status !== PayoutStatus.APPROVED &&
                payout.status !== PayoutStatus.PROCESSING) {
                throw new AppError('INVALID_PAYOUT_TRANSITION', `Pencairan berstatus ${payout.status} tidak dapat ditandai lunas`, 409);
            }
            const finance = await eventFinance(tx, payout.eventId);
            if (finance.balance < payout.netAmount) {
                throw new AppError('PAYOUT_INSUFFICIENT_BALANCE', 'Saldo ledger tidak mencukupi untuk mencairkan dana ini', 409);
            }
            const result = await tx.payout.updateMany({
                where: { id: payoutId, status: payout.status },
                data: {
                    status: PayoutStatus.PAID,
                    processedAt: new Date(),
                    provider: 'MANUAL_TRANSFER',
                    providerRef: input.providerRef,
                    transferProofFilename: input.transferProofFilename,
                    ...(input.notes !== undefined ? { notes: input.notes } : {}),
                },
            });
            if (result.count !== 1) {
                throw new AppError('PAYOUT_CHANGED', 'Pencairan berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await tx.financialLedgerEntry.create({
                data: {
                    entryType: LedgerEntryType.PAYOUT,
                    amount: -payout.netAmount,
                    organizerId: payout.organizerId,
                    eventId: payout.eventId,
                    payoutId: payout.id,
                    currency: 'IDR',
                    description: `Pencairan ${payout.payoutCode}`,
                },
            });
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'PAYOUT_PAID',
                    entity: 'payout',
                    entityId: payout.id,
                    metadata: {
                        payoutCode: payout.payoutCode,
                        netAmount: payout.netAmount,
                        providerRef: input.providerRef,
                    },
                },
            });
            return withTransferProofAvailability(await tx.payout.findUnique({ where: { id: payoutId }, include: payoutInclude }));
        });
    },
};
