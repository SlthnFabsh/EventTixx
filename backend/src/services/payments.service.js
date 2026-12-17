import { EmailStatus, OrderStatus, PaymentStatus, } from '@prisma/client';
import midtransClient from 'midtrans-client';
import { env } from '../config/env.js';
import { sendTicketEmail } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';
import { assertOrderAccess } from '../modules/orders/order-access.js';
import { provisionPaidGuestAccount } from './checkout-account.service.js';
import { completeOrderPayment, releaseOrderResources, } from './orders.service.js';
import { getEffectivePaymentStatus, getPaymentAction, resolveMidtransOutcome, verifyMidtransSignature, } from '../modules/payments/payments.logic.js';
import { eventActivationService } from './event-activation.service.js';
const createSnapClient = () => {
    if (!env.MIDTRANS_SERVER_KEY || !env.MIDTRANS_CLIENT_KEY) {
        throw new AppError('PAYMENT_NOT_CONFIGURED', 'Kredensial Midtrans belum dikonfigurasi', 503);
    }
    return new midtransClient.Snap({
        isProduction: env.MIDTRANS_IS_PRODUCTION,
        serverKey: env.MIDTRANS_SERVER_KEY,
        clientKey: env.MIDTRANS_CLIENT_KEY,
    });
};
const notificationAsJson = (notification) => JSON.parse(JSON.stringify(notification));
export const paymentsService = {
    async createSnapTransaction(actor, orderCode, accessToken) {
        const snap = createSnapClient();
        const prepared = await prisma.$transaction(async (tx) => {
            const [locked] = await tx.$queryRaw `
        SELECT "id"
        FROM "orders"
        WHERE "orderCode" = ${orderCode}
        FOR UPDATE
      `;
            if (!locked) {
                throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
            }
            const order = await tx.order.findUniqueOrThrow({
                where: { id: locked.id },
                include: {
                    items: {
                        include: { ticketCategory: { select: { name: true } } },
                    },
                },
            });
            assertOrderAccess(order, actor, accessToken);
            const now = new Date();
            if (order.status !== OrderStatus.PENDING || order.expiresAt <= now) {
                throw new AppError('ORDER_NOT_PAYABLE', 'Order tidak lagi menunggu pembayaran atau sudah kedaluwarsa', 409);
            }
            const existing = await tx.payment.findFirst({
                where: { orderId: order.id, status: PaymentStatus.PENDING },
                orderBy: { createdAt: 'desc' },
            });
            if (existing?.snapToken && existing.redirectUrl) {
                return { order, payment: existing, isExisting: true };
            }
            if (existing) {
                throw new AppError('PAYMENT_IN_PROGRESS', 'Transaksi pembayaran sedang diproses', 409);
            }
            const attempt = (await tx.payment.count({ where: { orderId: order.id } })) + 1;
            const payment = await tx.payment.create({
                data: {
                    orderId: order.id,
                    midtransOrderId: `${order.orderCode}-${attempt}`,
                    grossAmount: order.totalAmount,
                },
            });
            return { order, payment, isExisting: false };
        });
        if (prepared.isExisting) {
            return {
                midtransOrderId: prepared.payment.midtransOrderId,
                snapToken: prepared.payment.snapToken,
                redirectUrl: prepared.payment.redirectUrl,
            };
        }
        const minutesLeft = Math.max(1, Math.ceil((prepared.order.expiresAt.getTime() - Date.now()) / 60_000));
        try {
            const transaction = await snap.createTransaction({
                transaction_details: {
                    order_id: prepared.payment.midtransOrderId,
                    gross_amount: prepared.order.totalAmount,
                },
                customer_details: {
                    first_name: prepared.order.buyerName,
                    email: prepared.order.buyerEmail,
                    phone: prepared.order.buyerPhone,
                },
                item_details: [
                    {
                        id: prepared.order.orderCode,
                        price: prepared.order.totalAmount,
                        quantity: 1,
                        name: `EventTixx ${prepared.order.orderCode}`.slice(0, 50),
                    },
                ],
                expiry: { unit: 'minutes', duration: minutesLeft },
                callbacks: {
                    finish: `${env.APP_URL}/orders/${encodeURIComponent(prepared.order.orderCode)}?token=${encodeURIComponent(prepared.order.accessToken)}`,
                },
            });
            if (typeof transaction.token !== 'string' ||
                typeof transaction.redirect_url !== 'string') {
                throw new Error('Midtrans response missing Snap token or redirect URL');
            }
            const payment = await prisma.payment.update({
                where: { id: prepared.payment.id },
                data: {
                    snapToken: transaction.token,
                    redirectUrl: transaction.redirect_url,
                },
            });
            return {
                midtransOrderId: payment.midtransOrderId,
                snapToken: payment.snapToken,
                redirectUrl: payment.redirectUrl,
            };
        }
        catch (error) {
            await prisma.payment.updateMany({
                where: {
                    id: prepared.payment.id,
                    status: PaymentStatus.PENDING,
                    snapToken: null,
                },
                data: { status: PaymentStatus.FAILED },
            });
            console.error(`Midtrans transaction creation failed for ${prepared.order.orderCode}:`, error instanceof Error ? error.name : 'Unknown error');
            if (error instanceof AppError)
                throw error;
            throw new AppError('MIDTRANS_UNAVAILABLE', 'Tidak dapat membuat transaksi pembayaran saat ini', 502);
        }
    },
    async handleWebhook(notification) {
        if (!env.MIDTRANS_SIGNATURE_SECRET_KEY) {
            throw new AppError('PAYMENT_NOT_CONFIGURED', 'Kredensial Midtrans belum dikonfigurasi', 503);
        }
        if (!verifyMidtransSignature(notification, env.MIDTRANS_SIGNATURE_SECRET_KEY)) {
            throw new AppError('MIDTRANS_SIGNATURE_INVALID', 'Signature notifikasi Midtrans tidak valid', 403);
        }
        if (notification.order_id.startsWith('EA-')) {
            return eventActivationService.handleVerifiedWebhook(notification);
        }
        try {
            return await this.handleMidtransStatus(notification);
        }
        catch (error) {
            if (error instanceof AppError &&
                (error.code === 'PAYMENT_NOT_FOUND' ||
                    error.code === 'PAYMENT_AMOUNT_MISMATCH')) {
                if (error.code === 'PAYMENT_AMOUNT_MISMATCH') {
                    const payment = await prisma.payment.findUnique({
                        where: { midtransOrderId: notification.order_id },
                        select: { id: true },
                    });
                    if (payment) {
                        await prisma.payment.update({
                            where: { id: payment.id },
                            data: { rawNotification: notificationAsJson(notification) },
                        });
                    }
                }
                await prisma.auditLog.create({
                    data: {
                        action: 'MIDTRANS_NOTIFICATION_REQUIRES_RECONCILIATION',
                        entity: 'payment',
                        metadata: {
                            orderId: notification.order_id,
                            grossAmount: String(notification.gross_amount),
                            reason: error.code,
                            notification: notificationAsJson(notification),
                        },
                    },
                });
                console.error(`Signed Midtrans notification requires reconciliation for ${notification.order_id}: ${error.code}`);
                return { accepted: true, reconciliationRequired: true };
            }
            throw error;
        }
    },
    async handleMidtransStatus(notification) {
        const payment = await prisma.payment.findUnique({
            where: { midtransOrderId: notification.order_id },
        });
        if (!payment) {
            throw new AppError('PAYMENT_NOT_FOUND', 'Transaksi pembayaran tidak ditemukan', 404);
        }
        const amount = Number(notification.gross_amount);
        if (!Number.isSafeInteger(amount) || amount !== payment.grossAmount) {
            throw new AppError('PAYMENT_AMOUNT_MISMATCH', 'Jumlah pembayaran tidak sesuai dengan order', 400);
        }
        const outcome = resolveMidtransOutcome(notification);
        const rawNotification = notificationAsJson(notification);
        const result = await prisma.$transaction(async (tx) => {
            const currentPayment = await tx.payment.findUniqueOrThrow({
                where: { id: payment.id },
            });
            const [lockedOrder] = await tx.$queryRaw `
        SELECT "id"
        FROM "orders"
        WHERE "id" = ${payment.orderId}
        FOR UPDATE
      `;
            if (!lockedOrder) {
                throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
            }
            const order = await tx.order.findUniqueOrThrow({
                where: { id: payment.orderId },
                include: {
                    items: {
                        include: {
                            attendees: {
                                orderBy: { position: 'asc' },
                            },
                        },
                    },
                    voucherRedemption: true,
                    event: { select: { title: true } },
                },
            });
            const now = new Date();
            const paymentStatus = getEffectivePaymentStatus(currentPayment.status, outcome.paymentStatus);
            const action = getPaymentAction(order.status, outcome);
            const paidAt = outcome.settled
                ? currentPayment.paidAt ?? now
                : undefined;
            if (outcome.settled &&
                action === 'RECORD_ONLY' &&
                order.status !== OrderStatus.PAID &&
                currentPayment.status !== PaymentStatus.SETTLEMENT) {
                await tx.auditLog.create({
                    data: {
                        action: 'LATE_PAYMENT_REQUIRES_RECONCILIATION',
                        entity: 'order',
                        entityId: order.id,
                        metadata: {
                            orderCode: order.orderCode,
                            midtransOrderId: notification.order_id,
                            orderStatus: order.status,
                        },
                    },
                });
            }
            if (action !== 'RECORD_ONLY' && outcome.orderStatus) {
                const changed = await tx.order.updateMany({
                    where: { id: order.id, status: OrderStatus.PENDING },
                    data: {
                        status: outcome.orderStatus,
                        ...(outcome.settled ? { paidAt: now } : {}),
                    },
                });
                if (changed.count === 1) {
                    if (outcome.settled) {
                        const paidOrder = await provisionPaidGuestAccount(tx, order, env.JWT_REFRESH_SECRET);
                        await completeOrderPayment(tx, {
                            ...paidOrder,
                        });
                    }
                    else {
                        await releaseOrderResources(tx, order);
                    }
                }
            }
            else if (order.status === OrderStatus.PAID && outcome.settled) {
                if (currentPayment.status !== PaymentStatus.SETTLEMENT) {
                    await tx.auditLog.create({
                        data: {
                            action: 'DUPLICATE_SETTLEMENT_REQUIRES_RECONCILIATION',
                            entity: 'order',
                            entityId: order.id,
                            metadata: {
                                orderCode: order.orderCode,
                                midtransOrderId: notification.order_id,
                            },
                        },
                    });
                }
            }
            await tx.payment.update({
                where: { id: currentPayment.id },
                data: {
                    status: paymentStatus,
                    ...(notification.payment_type
                        ? { paymentType: notification.payment_type }
                        : {}),
                    ...(notification.transaction_id
                        ? { transactionId: notification.transaction_id }
                        : {}),
                    ...(notification.fraud_status
                        ? { fraudStatus: notification.fraud_status }
                        : {}),
                    rawNotification,
                    ...(paidAt ? { paidAt } : {}),
                },
            });
            let emailLogId;
            if (outcome.settled &&
                (action !== 'RECORD_ONLY' || order.status === OrderStatus.PAID)) {
                const existingEmail = await tx.emailLog.findFirst({
                    where: {
                        orderId: order.id,
                        type: 'TICKET',
                        status: { in: [EmailStatus.QUEUED, EmailStatus.SENT] },
                    },
                    select: { id: true },
                });
                if (!existingEmail) {
                    const emailLog = await tx.emailLog.create({
                        data: {
                            orderId: order.id,
                            toEmail: order.buyerEmail,
                            type: 'TICKET',
                            subject: `Tiket Anda untuk ${order.event.title} - ${order.orderCode}`,
                            status: EmailStatus.QUEUED,
                        },
                        select: { id: true },
                    });
                    emailLogId = emailLog.id;
                }
            }
            return {
                orderCode: order.orderCode,
                orderStatus: outcome.settled && order.status === OrderStatus.PENDING
                    ? OrderStatus.PAID
                    : outcome.orderStatus && order.status === OrderStatus.PENDING
                        ? outcome.orderStatus
                        : order.status,
                paymentStatus,
                emailLogId,
            };
        });
        if (result.emailLogId) {
            await sendTicketEmail(payment.orderId, result.emailLogId);
        }
        return {
            orderCode: result.orderCode,
            orderStatus: result.orderStatus,
            paymentStatus: result.paymentStatus,
        };
    },
    async syncOrderStatus(actor, orderCode, accessToken) {
        const order = await prisma.order.findUnique({
            where: { orderCode },
            include: {
                payments: {
                    where: { status: PaymentStatus.PENDING },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        });
        if (!order) {
            throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
        }
        assertOrderAccess(order, actor, accessToken);
        const payment = order.payments[0];
        if (!payment) {
            return { orderCode, orderStatus: order.status };
        }
        const snap = createSnapClient();
        const response = await snap.transaction.status(payment.midtransOrderId);
        if (response.order_id !== payment.midtransOrderId) {
            throw new AppError('MIDTRANS_ORDER_MISMATCH', 'Order ID dari Midtrans tidak sesuai', 502);
        }
        return this.handleMidtransStatus(response);
    },
};
