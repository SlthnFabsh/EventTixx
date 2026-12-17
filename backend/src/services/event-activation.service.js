import crypto from 'node:crypto';
import { ActivationPaymentKind, ActivationPaymentStatus, EventStatus, PaymentStatus, QuotaChangeStatus, WebhookStatus } from '@prisma/client';
import midtransClient from 'midtrans-client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { calculateActivationPrice, getActivationDue } from '../modules/events/event-activation-pricing.js';
import { managedEventWhere } from '../modules/organizers/access.js';
import { resolveMidtransOutcome } from '../modules/payments/payments.logic.js';
import { AppError } from '../utils/app-error.js';

const notificationAsJson = (notification) => JSON.parse(JSON.stringify(notification));

const makeSnapClient = () => {
    if (!env.MIDTRANS_SERVER_KEY || !env.MIDTRANS_CLIENT_KEY) {
        throw new AppError('PAYMENT_NOT_CONFIGURED', 'Kredensial Midtrans belum dikonfigurasi', 503);
    }
    return new midtransClient.Snap({
        isProduction: env.MIDTRANS_IS_PRODUCTION,
        serverKey: env.MIDTRANS_SERVER_KEY,
        clientKey: env.MIDTRANS_CLIENT_KEY,
    });
};

const invoiceData = (invoice) => ({
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    providerOrderId: invoice.providerOrderId,
    kind: invoice.kind,
    status: invoice.status,
    grossAmount: invoice.grossAmount,
    previousPaidAmount: invoice.previousPaidAmount,
    ticketFee: invoice.ticketFee,
    gateActivationFee: invoice.gateActivationFee,
    additionalGateFee: invoice.additionalGateFee,
    ticketQuota: invoice.ticketQuota,
    categoryCount: invoice.categoryCount,
    gateAccountCount: invoice.gateAccountCount,
    pricingSnapshot: invoice.pricingSnapshot,
    detailsSnapshot: invoice.detailsSnapshot,
    snapToken: invoice.snapToken,
    redirectUrl: invoice.redirectUrl,
    transactionId: invoice.transactionId,
    paymentType: invoice.paymentType,
    paidAt: invoice.paidAt,
    createdAt: invoice.createdAt,
    event: invoice.event,
    organizer: invoice.organizer,
});

const getSettings = async (client) => {
    const [settings, packages] = await Promise.all([
        client.eventActivationSetting.findUnique({ where: { id: 1 } }),
        client.eventPricingPackage.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    if (!settings || packages.length !== 6) {
        throw new AppError('ACTIVATION_PRICING_NOT_CONFIGURED', 'Konfigurasi harga aktivasi event belum lengkap', 503);
    }
    return { settings, packages };
};

const findManagedEvent = async (client, actor, eventId, lock = false) => {
    if (lock) {
        const [row] = await client.$queryRaw`
      SELECT "id" FROM "events" WHERE "id" = ${eventId} FOR UPDATE
    `;
        if (!row) {
            throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
        }
    }
    const event = await client.event.findFirst({
        where: {
            id: eventId,
            deletedAt: null,
            ...(await managedEventWhere(actor, client)),
        },
        include: {
            organizer: { select: { id: true, name: true, contactEmail: true, contactPhone: true } },
            categories: { orderBy: { createdAt: 'asc' } },
            staff: { select: { userId: true } },
            activation: { select: { id: true, paidAmount: true } },
        },
    });
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
    }
    return event;
};

const getCurrentCalculation = async (client, event) => {
    const { settings, packages } = await getSettings(client);
    const calculation = calculateActivationPrice({
        categories: event.categories,
        gateAccountCount: event.gateAccountCount,
        packages,
        settings,
    });
    if (event.staff.length > event.gateAccountCount) {
        throw new AppError('GATE_ASSIGNMENTS_EXCEED_LIMIT', 'Jumlah Gate Officer yang ditugaskan melebihi jumlah akun Gate pada paket aktivasi', 409);
    }
    return { settings, packages, calculation };
};

const createInvoice = async (tx, event, kind, calculation, dueAmount, paidAmount, detailsSnapshot, settings, packages) => {
    const id = crypto.randomUUID();
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return tx.eventActivationPayment.create({
        data: {
            id,
            invoiceNumber: `ACT-${date}-${suffix}`,
            providerOrderId: `EA-${id}`,
            eventId: event.id,
            organizerId: event.organizerId,
            kind,
            grossAmount: dueAmount,
            previousPaidAmount: paidAmount,
            ticketFee: calculation.ticketFee,
            gateActivationFee: calculation.gateActivationFee,
            additionalGateFee: calculation.additionalGateFee,
            ticketQuota: calculation.ticketQuota,
            categoryCount: calculation.categoryCount,
            gateAccountCount: calculation.gateAccountCount,
            pricingSnapshot: {
                packages: packages.map(({ id: packageId, name, minQuota, maxQuota, price }) => ({
                    id: packageId, name, minQuota, maxQuota, price,
                })),
                settings: {
                    gateActivationFee: settings.gateActivationFee,
                    freeGateAccounts: settings.freeGateAccounts,
                    additionalGateFee: settings.additionalGateFee,
                },
                calculation,
                requiredTotal: calculation.totalAmount,
                dueAmount,
            },
            detailsSnapshot,
        },
        include: {
            event: { select: { id: true, title: true } },
            organizer: { select: { id: true, name: true } },
        },
    });
};

const findPendingInvoice = (tx, eventId) => tx.eventActivationPayment.findFirst({
    where: { eventId, status: ActivationPaymentStatus.PENDING },
    orderBy: { createdAt: 'desc' },
});

const eventSnapshot = (event) => ({
    gateAccountCount: event.gateAccountCount,
    categories: event.categories.map((category) => ({
        id: category.id,
        name: category.name,
        quota: category.quota,
        sold: category.sold,
        reserved: category.reserved,
        isActive: category.isActive,
    })),
});

const applyQuotaChange = async (tx, change) => {
    const proposed = change.afterSnapshot;
    for (const item of proposed.categoryUpdates ?? []) {
        const category = await tx.ticketCategory.findFirst({
            where: { id: item.categoryId, eventId: change.eventId },
        });
        if (!category) {
            throw new AppError('TICKET_CATEGORY_NOT_FOUND', 'Kategori tiket tidak ditemukan saat mengaktifkan perubahan kuota', 409);
        }
        const quota = item.changes.quota ?? category.quota;
        if (quota < category.sold + category.reserved) {
            throw new AppError('QUOTA_BELOW_ALLOCATED', 'Kuota baru lebih kecil dari tiket terjual atau dipesan', 409);
        }
        await tx.ticketCategory.update({
            where: { id: category.id },
            data: item.changes,
        });
    }
    if (proposed.newCategory) {
        await tx.ticketCategory.create({
            data: { ...proposed.newCategory, eventId: change.eventId },
        });
    }
    if (proposed.gateAccountCount !== undefined) {
        const assignedCount = await tx.eventStaff.count({ where: { eventId: change.eventId } });
        if (assignedCount > proposed.gateAccountCount) {
            throw new AppError('GATE_ASSIGNMENTS_EXCEED_LIMIT', 'Jumlah Gate Officer yang ditugaskan melebihi jumlah akun Gate baru', 409);
        }
        await tx.event.update({
            where: { id: change.eventId },
            data: { gateAccountCount: proposed.gateAccountCount },
        });
    }
    await tx.eventQuotaChange.update({
        where: { id: change.id },
        data: { status: QuotaChangeStatus.APPLIED, appliedAt: new Date() },
    });
};

const statusFromOutcome = (paymentStatus) => {
    if (paymentStatus === PaymentStatus.SETTLEMENT) return ActivationPaymentStatus.PAID;
    if (paymentStatus === PaymentStatus.EXPIRED) return ActivationPaymentStatus.EXPIRED;
    if (paymentStatus === PaymentStatus.CANCELLED) return ActivationPaymentStatus.CANCELLED;
    if ([PaymentStatus.DENIED, PaymentStatus.FAILED].includes(paymentStatus)) return ActivationPaymentStatus.FAILED;
    return ActivationPaymentStatus.PENDING;
};

const isUniqueConflict = (error) => error?.code === 'P2002';

export const eventActivationService = {
    async quote(actor, eventId) {
        const event = await findManagedEvent(prisma, actor, eventId);
        const { calculation } = await getCurrentCalculation(prisma, event);
        const paidAmount = event.activation?.paidAmount ?? 0;
        const activationPaid = paidAmount > 0;
        return {
            event: { id: event.id, title: event.title, status: event.status },
            ...calculation,
            paidAmount,
            dueAmount: activationPaid ? 0 : calculation.totalAmount,
            activationPaid,
        };
    },

    async createInitialInvoice(actor, eventId) {
        return prisma.$transaction(async (tx) => {
            const event = await findManagedEvent(tx, actor, eventId, true);
            if (![EventStatus.DRAFT, EventStatus.REJECTED].includes(event.status)) {
                throw new AppError('EVENT_NOT_PAYABLE', 'Hanya event draft atau ditolak yang dapat memulai pembayaran aktivasi', 409);
            }
            const pending = await findPendingInvoice(tx, eventId);
            if (pending) {
                const invoice = await tx.eventActivationPayment.findUnique({
                    where: { id: pending.id },
                    include: {
                        event: { select: { id: true, title: true } },
                        organizer: { select: { id: true, name: true } },
                    },
                });
                return invoiceData(invoice);
            }
            const { settings, packages, calculation } = await getCurrentCalculation(tx, event);
            const paidAmount = event.activation?.paidAmount ?? 0;
            if (event.activation || paidAmount > 0) {
                throw new AppError('ACTIVATION_ALREADY_PAID', 'Biaya aktivasi event sudah lunas');
            }
            const dueAmount = calculation.totalAmount;
            return createInvoice(
                tx,
                event,
                ActivationPaymentKind.INITIAL,
                calculation,
                dueAmount,
                paidAmount,
                { categories: eventSnapshot(event).categories, gateAccountCount: event.gateAccountCount },
                settings,
                packages,
            );
        });
    },

    async createQuotaChange(actor, eventId, input) {
        return prisma.$transaction(async (tx) => {
            const event = await findManagedEvent(tx, actor, eventId, true);
            if ([EventStatus.PENDING_REVIEW, EventStatus.FINISHED, EventStatus.CANCELLED].includes(event.status)) {
                throw new AppError('EVENT_QUOTA_CHANGE_LOCKED', 'Kuota dan akun Gate tidak dapat diubah pada status event ini', 409);
            }
            const pending = await findPendingInvoice(tx, eventId);
            if (pending) {
                throw new AppError('ACTIVATION_PAYMENT_PENDING', 'Selesaikan atau tunggu status invoice aktivasi yang masih pending sebelum mengubah kuota', 409, {
                    paymentId: pending.id,
                });
            }
            const beforeSnapshot = eventSnapshot(event);
            const categoryUpdates = [];
            let proposedCategories = event.categories.map((category) => ({ ...category }));
            let newCategory;
            if (input.categoryId) {
                const current = event.categories.find((category) => category.id === input.categoryId);
                if (!current) {
                    throw new AppError('TICKET_CATEGORY_NOT_FOUND', 'Kategori tiket tidak ditemukan', 404);
                }
                const changes = input.categoryChanges;
                const nextQuota = changes.quota ?? current.quota;
                if (nextQuota < current.sold + current.reserved) {
                    throw new AppError('QUOTA_BELOW_ALLOCATED', 'Kuota tidak boleh lebih kecil dari tiket terjual dan dipesan', 400);
                }
                categoryUpdates.push({ categoryId: current.id, changes });
                proposedCategories = proposedCategories.map((category) =>
                    category.id === current.id ? { ...category, ...changes } : category);
            }
            if (input.newCategory) {
                newCategory = input.newCategory;
                proposedCategories = [...proposedCategories, { ...newCategory, isActive: true }];
            }
            const gateAccountCount = input.gateAccountCount ?? event.gateAccountCount;
            if (event.staff.length > gateAccountCount) {
                throw new AppError('GATE_ASSIGNMENTS_EXCEED_LIMIT', 'Jumlah akun Gate tidak boleh lebih kecil dari jumlah petugas yang sudah ditugaskan', 400);
            }
            const { settings, packages, calculation } = await getSettings(tx).then(({ settings, packages }) => ({
                settings,
                packages,
                calculation: calculateActivationPrice({
                    categories: proposedCategories,
                    gateAccountCount,
                    packages,
                    settings,
                }),
            }));
            const changesBillable = calculation.ticketQuota !== beforeSnapshot.categories
                .filter((category) => category.isActive)
                .reduce((total, category) => total + category.quota, 0) ||
                gateAccountCount !== event.gateAccountCount;
            const paidAmount = event.activation?.paidAmount ?? 0;
            const dueAmount = event.activation && changesBillable
                ? getActivationDue(calculation.totalAmount, paidAmount)
                : 0;
            const afterSnapshot = {
                categoryUpdates,
                ...(newCategory ? { newCategory } : {}),
                gateAccountCount,
                ticketQuota: calculation.ticketQuota,
                categoryCount: calculation.categoryCount,
                requiredTotal: calculation.totalAmount,
            };
            const changeData = {
                eventId,
                requestedById: actor.id,
                additionalAmount: dueAmount,
                beforeSnapshot,
                afterSnapshot,
            };
            if (dueAmount > 0) {
                const invoice = await createInvoice(
                    tx,
                    event,
                    ActivationPaymentKind.QUOTA_CHANGE,
                    calculation,
                    dueAmount,
                    paidAmount,
                    afterSnapshot,
                    settings,
                    packages,
                );
                const change = await tx.eventQuotaChange.create({
                    data: {
                        ...changeData,
                        activationPaymentId: invoice.id,
                        status: QuotaChangeStatus.PAYMENT_PENDING,
                    },
                });
                return {
                    requiresPayment: true,
                    payment: invoiceData({ ...invoice, quotaChange: change }),
                };
            }
            const change = await tx.eventQuotaChange.create({
                data: {
                    ...changeData,
                    status: QuotaChangeStatus.APPLIED,
                    appliedAt: new Date(),
                },
            });
            await applyQuotaChange(tx, change);
            await tx.auditLog.create({
                data: {
                    actorId: actor.id,
                    action: 'EVENT_QUOTA_CHANGE_APPLIED',
                    entity: 'event',
                    entityId: eventId,
                    metadata: { quotaChangeId: change.id, additionalAmount: 0 },
                },
            });
            return { requiresPayment: false, quotaChangeId: change.id };
        });
    },

    async startPayment(actor, paymentId) {
        const invoice = await this.getPayment(actor, paymentId);
        if (invoice.status !== ActivationPaymentStatus.PENDING) {
            throw new AppError('ACTIVATION_INVOICE_NOT_PAYABLE', 'Invoice aktivasi tidak lagi menunggu pembayaran', 409);
        }
        if (invoice.snapToken && invoice.redirectUrl) {
            return {
                paymentId: invoice.id,
                invoiceNumber: invoice.invoiceNumber,
                providerOrderId: invoice.providerOrderId,
                snapToken: invoice.snapToken,
                redirectUrl: invoice.redirectUrl,
            };
        }
        const snap = makeSnapClient();
        try {
            const transaction = await snap.createTransaction({
                transaction_details: {
                    order_id: invoice.providerOrderId,
                    gross_amount: invoice.grossAmount,
                },
                customer_details: {
                    first_name: invoice.organizer.name,
                    email: invoice.organizer.contactEmail,
                    phone: invoice.organizer.contactPhone ?? undefined,
                },
                item_details: [{
                    id: invoice.invoiceNumber,
                    price: invoice.grossAmount,
                    quantity: 1,
                    name: `Aktivasi Event ${invoice.event.title}`.slice(0, 50),
                }],
                callbacks: {
                    finish: `${env.APP_URL.replace(/\/+$/, '')}/workspace/activation/${encodeURIComponent(invoice.id)}`,
                },
            });
            if (typeof transaction.token !== 'string' || typeof transaction.redirect_url !== 'string') {
                throw new Error('Midtrans response missing Snap token or redirect URL');
            }
            const updated = await prisma.eventActivationPayment.update({
                where: { id: invoice.id },
                data: { snapToken: transaction.token, redirectUrl: transaction.redirect_url },
            });
            return {
                paymentId: updated.id,
                invoiceNumber: updated.invoiceNumber,
                providerOrderId: updated.providerOrderId,
                snapToken: updated.snapToken,
                redirectUrl: updated.redirectUrl,
            };
        }
        catch (error) {
            console.error(`Midtrans activation transaction creation failed for ${invoice.invoiceNumber}:`, error instanceof Error ? error.name : 'Unknown error');
            if (error instanceof AppError) throw error;
            throw new AppError('MIDTRANS_UNAVAILABLE', 'Tidak dapat membuat transaksi aktivasi saat ini', 502);
        }
    },

    async getPayment(actor, paymentId) {
        const invoice = await prisma.eventActivationPayment.findFirst({
            where: {
                id: paymentId,
                event: {
                    deletedAt: null,
                    ...(await managedEventWhere(actor)),
                },
            },
            include: {
                event: { select: { id: true, title: true } },
                organizer: { select: { id: true, name: true, contactEmail: true, contactPhone: true } },
            },
        });
        if (!invoice) {
            throw new AppError('ACTIVATION_INVOICE_NOT_FOUND', 'Invoice aktivasi tidak ditemukan', 404);
        }
        return invoiceData(invoice);
    },

    async syncPayment(actor, paymentId) {
        const invoice = await this.getPayment(actor, paymentId);
        if (invoice.status !== ActivationPaymentStatus.PENDING) {
            return invoice;
        }
        const response = await makeSnapClient().transaction.status(invoice.providerOrderId);
        if (response.order_id !== invoice.providerOrderId) {
            throw new AppError('MIDTRANS_ORDER_MISMATCH', 'Order ID dari Midtrans tidak sesuai', 502);
        }
        await this.processStatus(response);
        return this.getPayment(actor, paymentId);
    },

    async handleVerifiedWebhook(notification) {
        return this.processStatus(notification);
    },

    async processStatus(notification) {
        const invoice = await prisma.eventActivationPayment.findUnique({
            where: { providerOrderId: notification.order_id },
        });
        if (!invoice) {
            throw new AppError('ACTIVATION_INVOICE_NOT_FOUND', 'Invoice aktivasi tidak ditemukan', 404);
        }
        const amount = Number(notification.gross_amount);
        if (!Number.isSafeInteger(amount) || amount !== invoice.grossAmount) {
            throw new AppError('PAYMENT_AMOUNT_MISMATCH', 'Jumlah pembayaran aktivasi tidak sesuai dengan invoice', 400);
        }
        const outcome = resolveMidtransOutcome(notification);
        const incomingStatus = statusFromOutcome(outcome.paymentStatus);
        const dedupeKey = crypto.createHash('sha256')
            .update([
                notification.order_id,
                notification.transaction_id ?? '',
                notification.transaction_status,
                notification.status_code,
            ].join(':'))
            .digest('hex');
        try {
            const result = await prisma.$transaction(async (tx) => {
                const [locked] = await tx.$queryRaw`
          SELECT "id" FROM "event_activation_payments" WHERE "id" = ${invoice.id} FOR UPDATE
        `;
                if (!locked) {
                    throw new AppError('ACTIVATION_INVOICE_NOT_FOUND', 'Invoice aktivasi tidak ditemukan', 404);
                }
                const duplicate = await tx.webhookEvent.findUnique({ where: { dedupeKey } });
                const current = await tx.eventActivationPayment.findUniqueOrThrow({ where: { id: invoice.id } });
                if (duplicate) return { status: current.status, duplicate: true };
                const webhook = await tx.webhookEvent.create({
                    data: {
                        provider: 'MIDTRANS',
                        dedupeKey,
                        eventType: notification.transaction_status,
                        payload: notificationAsJson(notification),
                        signatureValid: true,
                        status: WebhookStatus.RECEIVED,
                    },
                });
                const nextStatus = current.status === ActivationPaymentStatus.PAID
                    ? ActivationPaymentStatus.PAID
                    : incomingStatus === ActivationPaymentStatus.PAID || current.status === ActivationPaymentStatus.PENDING
                        ? incomingStatus
                        : current.status;
                await tx.eventActivationPayment.update({
                    where: { id: current.id },
                    data: {
                        status: nextStatus,
                        ...(notification.transaction_id ? { transactionId: notification.transaction_id } : {}),
                        ...(notification.payment_type ? { paymentType: notification.payment_type } : {}),
                        rawNotification: notificationAsJson(notification),
                        ...(nextStatus === ActivationPaymentStatus.PAID
                            ? { paidAt: current.paidAt ?? new Date() }
                            : {}),
                    },
                });
                if (nextStatus === ActivationPaymentStatus.PAID && current.status !== ActivationPaymentStatus.PAID) {
                    const activation = await tx.eventActivation.upsert({
                        where: { eventId: current.eventId },
                        create: {
                            eventId: current.eventId,
                            organizerId: current.organizerId,
                            paidAmount: current.grossAmount,
                        },
                        update: { paidAmount: { increment: current.grossAmount } },
                    });
                    if (current.kind === ActivationPaymentKind.QUOTA_CHANGE) {
                        const change = await tx.eventQuotaChange.findUnique({
                            where: { activationPaymentId: current.id },
                        });
                        if (!change) {
                            throw new AppError('QUOTA_CHANGE_NOT_FOUND', 'Data perubahan kuota invoice tidak ditemukan', 409);
                        }
                        await applyQuotaChange(tx, change);
                    }
                    await tx.auditLog.create({
                        data: {
                            actorId: null,
                            action: 'EVENT_ACTIVATION_PAYMENT_PAID',
                            entity: 'event_activation_payment',
                            entityId: current.id,
                            metadata: {
                                invoiceNumber: current.invoiceNumber,
                                eventId: current.eventId,
                                amount: current.grossAmount,
                                paidAmount: activation.paidAmount,
                            },
                        },
                    });
                }
                else if ([
                    ActivationPaymentStatus.FAILED,
                    ActivationPaymentStatus.EXPIRED,
                    ActivationPaymentStatus.CANCELLED,
                ].includes(nextStatus) && current.kind === ActivationPaymentKind.QUOTA_CHANGE) {
                    await tx.eventQuotaChange.updateMany({
                        where: {
                            activationPaymentId: current.id,
                            status: QuotaChangeStatus.PAYMENT_PENDING,
                        },
                        data: { status: QuotaChangeStatus.CANCELLED },
                    });
                }
                await tx.webhookEvent.update({
                    where: { id: webhook.id },
                    data: { status: WebhookStatus.PROCESSED, processedAt: new Date() },
                });
                return { status: nextStatus, duplicate: false };
            });
            return { accepted: true, ...result };
        }
        catch (error) {
            if (isUniqueConflict(error)) return { accepted: true, duplicate: true };
            throw error;
        }
    },

    async getAdminPricing() {
        const { settings, packages } = await getSettings(prisma);
        return { ...settings, ticketPackages: packages };
    },

    async updateAdminPricing(actorId, input) {
        return prisma.$transaction(async (tx) => {
            const previous = await getSettings(tx);
            const existingIds = previous.packages.map((item) => item.id).sort();
            const inputIds = input.ticketPackages.map((item) => item.id).sort();
            if (existingIds.length !== inputIds.length || existingIds.some((id, index) => id !== inputIds[index])) {
                throw new AppError('ACTIVATION_PACKAGE_MISMATCH', 'Semua paket kuota harus diperbarui dengan ID paket yang tersedia', 400);
            }
            const updated = await tx.eventActivationSetting.update({
                where: { id: 1 },
                data: {
                    gateActivationFee: input.gateActivationFee,
                    freeGateAccounts: input.freeGateAccounts,
                    additionalGateFee: input.additionalGateFee,
                },
            });
            for (const item of input.ticketPackages) {
                await tx.eventPricingPackage.update({
                    where: { id: item.id },
                    data: { price: item.price },
                });
            }
            const packages = await tx.eventPricingPackage.findMany({ orderBy: { sortOrder: 'asc' } });
            await tx.auditLog.create({
                data: {
                    actorId,
                    action: 'EVENT_ACTIVATION_PRICING_UPDATED',
                    entity: 'event_activation_settings',
                    entityId: '1',
                    metadata: {
                        before: {
                            settings: {
                                gateActivationFee: previous.settings.gateActivationFee,
                                freeGateAccounts: previous.settings.freeGateAccounts,
                                additionalGateFee: previous.settings.additionalGateFee,
                            },
                            packages: previous.packages.map(({ id, price }) => ({ id, price })),
                        },
                        after: {
                            settings: {
                                gateActivationFee: updated.gateActivationFee,
                                freeGateAccounts: updated.freeGateAccounts,
                                additionalGateFee: updated.additionalGateFee,
                            },
                            packages: packages.map(({ id, price }) => ({ id, price })),
                        },
                    },
                },
            });
            return { ...updated, ticketPackages: packages };
        });
    },

    async listAdminPayments(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.q
                ? {
                    OR: [
                        { invoiceNumber: { contains: input.q, mode: 'insensitive' } },
                        { event: { title: { contains: input.q, mode: 'insensitive' } } },
                        { organizer: { name: { contains: input.q, mode: 'insensitive' } } },
                    ],
                }
                : {}),
        };
        const [items, total] = await Promise.all([
            prisma.eventActivationPayment.findMany({
                where,
                include: {
                    event: { select: { id: true, title: true } },
                    organizer: { select: { id: true, name: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip: (input.page - 1) * input.limit,
                take: input.limit,
            }),
            prisma.eventActivationPayment.count({ where }),
        ]);
        return {
            items: items.map(invoiceData),
            pagination: {
                page: input.page,
                limit: input.limit,
                total,
                totalPages: Math.ceil(total / input.limit),
            },
        };
    },
};
