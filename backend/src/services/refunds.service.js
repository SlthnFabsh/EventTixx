import { CommissionStatus, LedgerEntryType, OrderStatus, PaymentStatus, PointType, RefundStatus, RoleName, TicketStatus, } from '@prisma/client';
import { customAlphabet } from 'nanoid';
import { prisma } from '../lib/prisma.js';
import { getManagedOrganizerIds } from '../modules/organizers/access.js';
import { computeCommissionReversal, computeRefundBaseAmount, } from '../modules/refunds/refund.logic.js';
import { AppError } from '../utils/app-error.js';
const OPEN_REFUND_STATUSES = [
    RefundStatus.REQUESTED,
    RefundStatus.APPROVED,
    RefundStatus.PROCESSING,
    RefundStatus.COMPLETED,
];
const createRefundCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);
const buildRefundCode = () => {
    const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    return `RF-${date}-${createRefundCode()}`;
};
const refundInclude = {
    order: {
        select: {
            id: true,
            orderCode: true,
            buyerName: true,
            buyerEmail: true,
            totalAmount: true,
            status: true,
        },
    },
    event: { select: { id: true, title: true } },
    organizer: { select: { id: true, name: true } },
    requestedBy: { select: { id: true, name: true, email: true } },
    approvedBy: { select: { id: true, name: true, email: true } },
};
const findOrderForActor = async (actor, orderId) => {
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: {
            id: true,
            orderCode: true,
            userId: true,
            organizerId: true,
            eventId: true,
            status: true,
            subtotal: true,
            discountAmount: true,
            totalAmount: true,
            commissionAmount: true,
            pointsUsed: true,
            refundedAmount: true,
        },
    });
    if (!order) {
        throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
    }
    if (actor.role === RoleName.CUSTOMER) {
        if (order.userId !== actor.id) {
            throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
        }
        return order;
    }
    const organizerIds = await getManagedOrganizerIds(actor);
    if (organizerIds !== null && !organizerIds.includes(order.organizerId)) {
        throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
    }
    return order;
};
export const refundsService = {
    async request(actor, orderId, input) {
        const order = await findOrderForActor(actor, orderId);
        if (order.status !== OrderStatus.PAID) {
            throw new AppError('ORDER_NOT_REFUNDABLE', 'Hanya order lunas yang dapat direfund', 409);
        }
        const existing = await prisma.refund.findFirst({
            where: { orderId, status: { in: OPEN_REFUND_STATUSES } },
            select: { id: true },
        });
        if (existing) {
            throw new AppError('REFUND_ALREADY_EXISTS', 'Order ini sudah memiliki pengajuan refund', 409);
        }
        const payment = await prisma.payment.findFirst({
            where: { orderId, paidAt: { not: null } },
            orderBy: { paidAt: 'desc' },
            select: { id: true },
        });
        return prisma.$transaction(async (tx) => {
            const refund = await tx.refund.create({
                data: {
                    refundCode: buildRefundCode(),
                    orderId: order.id,
                    paymentId: payment?.id ?? null,
                    organizerId: order.organizerId,
                    eventId: order.eventId,
                    amount: order.totalAmount,
                    reason: input.reason ?? null,
                    status: RefundStatus.REQUESTED,
                    requestedById: actor.id,
                },
            });
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'REFUND_REQUESTED',
                    entity: 'refund',
                    entityId: refund.id,
                    metadata: {
                        refundCode: refund.refundCode,
                        orderCode: order.orderCode,
                        amount: refund.amount,
                    },
                },
            });
            return tx.refund.findUnique({ where: { id: refund.id }, include: refundInclude });
        });
    },
    async adminList(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.organizerId ? { organizerId: input.organizerId } : {}),
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.q
                ? {
                    OR: [
                        { refundCode: { contains: input.q, mode: 'insensitive' } },
                        { order: { orderCode: { contains: input.q, mode: 'insensitive' } } },
                        { order: { buyerEmail: { contains: input.q, mode: 'insensitive' } } },
                    ],
                }
                : {}),
        };
        const [items, total] = await Promise.all([
            prisma.refund.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    refundCode: true,
                    amount: true,
                    status: true,
                    reason: true,
                    notes: true,
                    commissionReversalAmount: true,
                    createdAt: true,
                    processedAt: true,
                    order: {
                        select: {
                            id: true,
                            orderCode: true,
                            buyerName: true,
                            buyerEmail: true,
                            totalAmount: true,
                        },
                    },
                    event: { select: { id: true, title: true } },
                    organizer: { select: { id: true, name: true } },
                },
            }),
            prisma.refund.count({ where }),
        ]);
        return {
            items,
            pagination: {
                page: input.page,
                limit: input.limit,
                total,
                totalPages: Math.ceil(total / input.limit),
            },
        };
    },
    async adminGet(refundId) {
        const refund = await prisma.refund.findUnique({
            where: { id: refundId },
            include: {
                ...refundInclude,
                payment: {
                    select: {
                        id: true,
                        paymentType: true,
                        status: true,
                        grossAmount: true,
                        refundedAmount: true,
                    },
                },
                ledgerEntries: {
                    orderBy: { createdAt: 'asc' },
                    select: { id: true, entryType: true, amount: true, description: true },
                },
            },
        });
        if (!refund) {
            throw new AppError('REFUND_NOT_FOUND', 'Refund tidak ditemukan', 404);
        }
        return refund;
    },
    async approve(actor, refundId) {
        return prisma.$transaction(async (tx) => {
            const refund = await tx.refund.findUnique({
                where: { id: refundId },
                include: {
                    order: {
                        select: {
                            id: true,
                            orderCode: true,
                            userId: true,
                            status: true,
                            subtotal: true,
                            discountAmount: true,
                            commissionAmount: true,
                            pointsUsed: true,
                            pointsEarned: true,
                        },
                    },
                },
            });
            if (!refund) {
                throw new AppError('REFUND_NOT_FOUND', 'Refund tidak ditemukan', 404);
            }
            if (refund.status !== RefundStatus.REQUESTED) {
                throw new AppError('INVALID_REFUND_TRANSITION', `Refund berstatus ${refund.status} tidak dapat disetujui`, 409);
            }
            const order = refund.order;
            if (order.status !== OrderStatus.PAID) {
                throw new AppError('ORDER_NOT_REFUNDABLE', 'Order tidak lagi berstatus lunas', 409);
            }
            const baseAmount = computeRefundBaseAmount(order);
            const commissionReversalAmount = computeCommissionReversal(baseAmount, baseAmount, order.commissionAmount);
            const now = new Date();
            const orderChanged = await tx.order.updateMany({
                where: { id: order.id, status: OrderStatus.PAID },
                data: {
                    status: OrderStatus.REFUNDED,
                    refundedAmount: { increment: refund.amount },
                },
            });
            if (orderChanged.count !== 1) {
                throw new AppError('ORDER_NOT_REFUNDABLE', 'Order berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await tx.ticket.updateMany({
                where: {
                    orderId: order.id,
                    status: { in: [TicketStatus.ACTIVE, TicketStatus.USED] },
                },
                data: { status: TicketStatus.CANCELLED },
            });
            if (refund.paymentId) {
                await tx.payment.update({
                    where: { id: refund.paymentId },
                    data: {
                        refundedAmount: { increment: refund.amount },
                        status: PaymentStatus.REFUNDED,
                    },
                });
            }
            await tx.commissionTransaction.updateMany({
                where: { orderId: order.id },
                data: { status: CommissionStatus.REVERSED },
            });
            const entries = [];
            if (baseAmount > 0) {
                entries.push({
                    entryType: LedgerEntryType.REFUND,
                    amount: -baseAmount,
                    description: `Refund order ${order.orderCode}`,
                });
            }
            if (commissionReversalAmount > 0) {
                entries.push({
                    entryType: LedgerEntryType.COMMISSION_REVERSAL,
                    amount: commissionReversalAmount,
                    description: `Pembalikan komisi order ${order.orderCode}`,
                });
            }
            if (entries.length > 0) {
                await tx.financialLedgerEntry.createMany({
                    data: entries.map((entry) => ({
                        ...entry,
                        organizerId: refund.organizerId,
                        eventId: refund.eventId,
                        orderId: order.id,
                        refundId: refund.id,
                        currency: 'IDR',
                    })),
                });
            }
            if (order.pointsUsed > 0 && order.userId) {
                const user = await tx.user.update({
                    where: { id: order.userId },
                    data: { pointBalance: { increment: order.pointsUsed } },
                    select: { pointBalance: true },
                });
                await tx.pointTransaction.create({
                    data: {
                        userId: order.userId,
                        orderId: order.id,
                        type: PointType.REFUND,
                        points: order.pointsUsed,
                        balanceAfter: user.pointBalance,
                        note: `Pengembalian poin refund order ${order.orderCode}`,
                    },
                });
                await tx.auditLog.create({
                    data: {
                        actorId: actor.id,
                        action: 'POINTS_REFUND_RETURNED',
                        entityType: 'order',
                        entityId: order.id,
                        metadata: {
                            orderCode: order.orderCode,
                            refundId: refund.id,
                            pointsReturned: order.pointsUsed,
                            balanceAfter: user.pointBalance,
                        },
                    },
                });
            }
            let cashRefundDeduction = 0;
            if (order.pointsEarned > 0 && order.userId) {
                const currentUser = await tx.user.findUnique({
                    where: { id: order.userId },
                    select: { pointBalance: true },
                });
                const currentBalance = currentUser?.pointBalance ?? 0;
                const clawbackFromBalance = Math.min(currentBalance, order.pointsEarned);
                cashRefundDeduction = order.pointsEarned - clawbackFromBalance;
                let balanceAfter = currentBalance;
                if (clawbackFromBalance > 0) {
                    const updatedUser = await tx.user.update({
                        where: { id: order.userId },
                        data: { pointBalance: { decrement: clawbackFromBalance } },
                        select: { pointBalance: true },
                    });
                    balanceAfter = updatedUser.pointBalance;
                    await tx.pointTransaction.create({
                        data: {
                            userId: order.userId,
                            orderId: order.id,
                            type: PointType.EARN_REVERSAL,
                            points: -clawbackFromBalance,
                            balanceAfter,
                            note: `Penarikan kembali poin refund order ${order.orderCode}`,
                        },
                    });
                }
                await tx.auditLog.create({
                    data: {
                        actorId: actor.id,
                        action: 'POINTS_EARNED_REVERSAL',
                        entityType: 'order',
                        entityId: order.id,
                        metadata: {
                            orderCode: order.orderCode,
                            refundId: refund.id,
                            pointsEarned: order.pointsEarned,
                            clawbackFromBalance,
                            cashRefundDeduction,
                            balanceAfter,
                        },
                    },
                });
            }
            const changed = await tx.refund.updateMany({
                where: { id: refundId, status: RefundStatus.REQUESTED },
                data: {
                    status: RefundStatus.COMPLETED,
                    approvedAt: now,
                    approvedById: actor.id,
                    processedAt: now,
                    provider: 'MANUAL',
                    commissionReversalAmount,
                    ...(cashRefundDeduction > 0 ? { amount: Math.max(refund.amount - cashRefundDeduction, 0) } : {}),
                    gatewayFeeReversalAmount: 0,
                },
            });
            if (changed.count !== 1) {
                throw new AppError('REFUND_CHANGED', 'Refund berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'REFUND_COMPLETED',
                    entity: 'refund',
                    entityId: refundId,
                    metadata: {
                        refundCode: refund.refundCode,
                        orderCode: order.orderCode,
                        amount: refund.amount,
                        commissionReversalAmount,
                    },
                },
            });
            return tx.refund.findUnique({ where: { id: refundId }, include: refundInclude });
        });
    },
    async reject(actor, refundId, reason) {
        return prisma.$transaction(async (tx) => {
            const refund = await tx.refund.findUnique({
                where: { id: refundId },
                select: { id: true, status: true, refundCode: true },
            });
            if (!refund) {
                throw new AppError('REFUND_NOT_FOUND', 'Refund tidak ditemukan', 404);
            }
            if (refund.status !== RefundStatus.REQUESTED) {
                throw new AppError('INVALID_REFUND_TRANSITION', `Refund berstatus ${refund.status} tidak dapat ditolak`, 409);
            }
            const changed = await tx.refund.updateMany({
                where: { id: refundId, status: RefundStatus.REQUESTED },
                data: {
                    status: RefundStatus.REJECTED,
                    approvedAt: new Date(),
                    approvedById: actor.id,
                    notes: reason,
                },
            });
            if (changed.count !== 1) {
                throw new AppError('REFUND_CHANGED', 'Refund berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'REFUND_REJECTED',
                    entity: 'refund',
                    entityId: refundId,
                    metadata: { refundCode: refund.refundCode, reason },
                },
            });
            return tx.refund.findUnique({ where: { id: refundId }, include: refundInclude });
        });
    },
};
