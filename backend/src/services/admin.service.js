import { EventStatus, OrderStatus, PaymentStatus, PayoutStatus, RefundStatus, RoleName, TicketStatus, } from '@prisma/client';
import { env } from '../config/env.js';
import { createEmailVerificationToken } from '../lib/email-verification.js';
import { sendTicketEmail, sendVerificationEmail } from '../lib/mailer.js';
import { invalidateRbacCache } from '../lib/rbac.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';
const pageResult = (items, total, page, limit) => ({
    items,
    pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    },
});
const dateFilter = (from, to) => {
    if (!from && !to)
        return undefined;
    const end = to ? new Date(to) : undefined;
    if (end)
        end.setUTCHours(23, 59, 59, 999);
    return {
        ...(from ? { gte: from } : {}),
        ...(end ? { lte: end } : {}),
    };
};
export const adminService = {
    async listOrders(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.from || input.to
                ? { createdAt: dateFilter(input.from, input.to) }
                : {}),
            ...(input.paymentType
                ? {
                    payments: {
                        some: {
                            paymentType: {
                                contains: input.paymentType,
                                mode: 'insensitive',
                            },
                        },
                    },
                }
                : {}),
            ...(input.q
                ? {
                    OR: [
                        { orderCode: { contains: input.q, mode: 'insensitive' } },
                        { buyerEmail: { contains: input.q, mode: 'insensitive' } },
                        { buyerPhone: { contains: input.q, mode: 'insensitive' } },
                    ],
                }
                : {}),
        };
        const [orders, total] = await Promise.all([
            prisma.order.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    orderCode: true,
                    buyerName: true,
                    buyerEmail: true,
                    buyerPhone: true,
                    totalAmount: true,
                    status: true,
                    createdAt: true,
                    paidAt: true,
                    event: { select: { id: true, title: true } },
                    payments: {
                        select: { paymentType: true, status: true, grossAmount: true },
                        orderBy: { createdAt: 'desc' },
                    },
                },
            }),
            prisma.order.count({ where }),
        ]);
        return pageResult(orders, total, input.page, input.limit);
    },
    async getOrder(id) {
        const order = await prisma.order.findUnique({
            where: { id },
            select: {
                id: true,
                orderCode: true,
                buyerName: true,
                buyerEmail: true,
                buyerPhone: true,
                subtotal: true,
                discountAmount: true,
                pointsUsed: true,
                pointsEarned: true,
                serviceFeeAmount: true,
                localTaxAmount: true,
                protectionAmount: true,
                totalAmount: true,
                commissionAmount: true,
                gatewayFeeAmount: true,
                organizerNetAmount: true,
                refundedAmount: true,
                status: true,
                createdAt: true,
                expiresAt: true,
                paidAt: true,
                event: {
                    select: { id: true, title: true, venueName: true, startAt: true },
                },
                user: { select: { id: true, name: true, email: true } },
                items: {
                    include: { ticketCategory: { select: { name: true } } },
                },
                payments: {
                    orderBy: { createdAt: 'desc' },
                },
                tickets: {
                    select: {
                        ticketCode: true,
                        status: true,
                        holderName: true,
                        usedAt: true,
                        createdAt: true,
                        ticketCategory: { select: { name: true } },
                    },
                },
                emailLogs: { orderBy: { createdAt: 'desc' } },
            },
        });
        if (!order) {
            throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
        }
        return order;
    },
    async dashboard() {
        const start = new Date();
        start.setUTCHours(0, 0, 0, 0);
        start.setUTCDate(start.getUTCDate() - 29);
        const [revenue, statusGroups, ticketsSold, topEventGroups, daily] = await Promise.all([
            prisma.order.aggregate({
                where: { status: OrderStatus.PAID },
                _sum: { totalAmount: true },
            }),
            prisma.order.groupBy({
                by: ['status'],
                _count: { _all: true },
            }),
            prisma.ticket.count({
                where: { status: { in: [TicketStatus.ACTIVE, TicketStatus.USED] } },
            }),
            prisma.ticket.groupBy({
                by: ['eventId'],
                where: { status: { in: [TicketStatus.ACTIVE, TicketStatus.USED] } },
                _count: { id: true },
                orderBy: { _count: { id: 'desc' } },
                take: 5,
            }),
            prisma.$queryRaw `
          SELECT DATE_TRUNC('day', "paidAt")::date AS "date",
            SUM("totalAmount")::bigint AS "revenue",
            COUNT(*)::int AS "orderCount"
          FROM "orders"
          WHERE "status" = ${OrderStatus.PAID}::"OrderStatus"
            AND "paidAt" >= ${start}
          GROUP BY 1
          ORDER BY 1
        `,
        ]);
        const orderCounts = Object.fromEntries(Object.values(OrderStatus).map((status) => [status, 0]));
        for (const group of statusGroups) {
            orderCounts[group.status] = group._count._all;
        }
        const totalEvents = await prisma.event.count({ where: { deletedAt: null } });
        const totalCustomers = await prisma.user.count({
            where: { role: { name: RoleName.CUSTOMER } },
        });
        const pendingEvents = await prisma.event.count({
            where: { deletedAt: null, status: EventStatus.PENDING_REVIEW },
        });
        const pendingPayouts = await prisma.payout.count({
            where: { status: { in: [PayoutStatus.REQUESTED, PayoutStatus.UNDER_REVIEW] } },
        });
        const pendingRefunds = await prisma.refund.count({
            where: { status: RefundStatus.REQUESTED },
        });
        const recentOrders = await prisma.order.findMany({
            take: 6,
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                orderCode: true,
                buyerName: true,
                buyerEmail: true,
                totalAmount: true,
                status: true,
                createdAt: true,
                paidAt: true,
                event: { select: { id: true, title: true } },
                payments: {
                    select: {
                        status: true,
                        paymentType: true,
                        provider: true,
                        grossAmount: true,
                    },
                    orderBy: { createdAt: 'desc' },
                    take: 2,
                },
            },
        });
        const eventIds = topEventGroups.map((group) => group.eventId);
        const events = await prisma.event.findMany({
            where: { id: { in: eventIds } },
            select: { id: true, title: true },
        });
        const eventTitles = new Map(events.map((event) => [event.id, event.title]));
        const topEvents = topEventGroups.map((group) => ({
            eventId: group.eventId,
            title: eventTitles.get(group.eventId) ?? 'Event tidak ditemukan',
            ticketsSold: group._count.id,
        }));
        const trendByDate = new Map(daily.map((row) => [
            row.date.toISOString().slice(0, 10),
            { revenue: Number(row.revenue), orders: row.orderCount },
        ]));
        const revenueTrend = Array.from({ length: 30 }, (_, index) => {
            const date = new Date(start);
            date.setUTCDate(start.getUTCDate() + index);
            const key = date.toISOString().slice(0, 10);
            const values = trendByDate.get(key);
            return {
                date: key,
                revenue: values?.revenue ?? 0,
                orders: values?.orders ?? 0,
            };
        });
        return {
            totalRevenue: revenue._sum.totalAmount ?? 0,
            orderCounts,
            totalOrders: Object.values(orderCounts).reduce((sum, count) => sum + count, 0),
            ticketsSold,
            totalEvents,
            totalCustomers,
            pendingEvents,
            pendingPayouts,
            pendingRefunds,
            recentOrders,
            topEvents,
            revenueTrend,
        };
    },
    async listPayments(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.from || input.to
                ? { createdAt: dateFilter(input.from, input.to) }
                : {}),
            ...(input.q
                ? {
                    OR: [
                        { midtransOrderId: { contains: input.q, mode: 'insensitive' } },
                        { transactionId: { contains: input.q, mode: 'insensitive' } },
                        { paymentType: { contains: input.q, mode: 'insensitive' } },
                        {
                            order: {
                                is: { orderCode: { contains: input.q, mode: 'insensitive' } },
                            },
                        },
                        {
                            order: {
                                is: { buyerName: { contains: input.q, mode: 'insensitive' } },
                            },
                        },
                        {
                            order: {
                                is: { buyerEmail: { contains: input.q, mode: 'insensitive' } },
                            },
                        },
                    ],
                }
                : {}),
        };
        const [items, total, groups] = await Promise.all([
            prisma.payment.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    orderId: true,
                    midtransOrderId: true,
                    transactionId: true,
                    paymentType: true,
                    fraudStatus: true,
                    status: true,
                    grossAmount: true,
                    provider: true,
                    refundedAmount: true,
                    paidAt: true,
                    createdAt: true,
                    updatedAt: true,
                    order: {
                        select: {
                            id: true,
                            orderCode: true,
                            buyerName: true,
                            buyerEmail: true,
                            totalAmount: true,
                            status: true,
                            event: { select: { id: true, title: true } },
                        },
                    },
                    _count: { select: { refunds: true } },
                },
            }),
            prisma.payment.count({ where }),
            prisma.payment.groupBy({
                by: ['status'],
                _count: { _all: true },
                _sum: { grossAmount: true, refundedAmount: true },
            }),
        ]);
        const statusCounts = Object.fromEntries(Object.values(PaymentStatus).map((status) => [status, 0]));
        const statusAmounts = Object.fromEntries(Object.values(PaymentStatus).map((status) => [status, 0]));
        let totalGrossAmount = 0;
        let totalRefundedAmount = 0;
        for (const group of groups) {
            statusCounts[group.status] = group._count._all;
            statusAmounts[group.status] = group._sum.grossAmount ?? 0;
            totalGrossAmount += group._sum.grossAmount ?? 0;
            totalRefundedAmount += group._sum.refundedAmount ?? 0;
        }
        return {
            ...pageResult(items, total, input.page, input.limit),
            summary: {
                totalPayments: total,
                totalGrossAmount,
                settledAmount: statusAmounts[PaymentStatus.SETTLEMENT],
                refundedAmount: totalRefundedAmount,
                statusCounts,
                statusAmounts,
            },
        };
    },
    async reports(input) {
        const paidOrderWhere = {
            status: OrderStatus.PAID,
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.from || input.to
                ? { paidAt: dateFilter(input.from, input.to) }
                : {}),
        };
        const refundWhere = {
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.from || input.to
                ? { createdAt: dateFilter(input.from, input.to) }
                : {}),
        };
        const payoutWhere = {
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.from || input.to
                ? { createdAt: dateFilter(input.from, input.to) }
                : {}),
        };
        const events = await prisma.event.findMany({
            where: {
                deletedAt: null,
                ...(input.eventId ? { id: input.eventId } : {}),
            },
            select: {
                id: true,
                title: true,
                status: true,
                startAt: true,
                organizer: { select: { name: true } },
            },
            orderBy: { startAt: 'desc' },
        });
        const orderAggregate = await prisma.order.aggregate({
            where: paidOrderWhere,
            _count: { _all: true },
            _sum: {
                subtotal: true,
                discountAmount: true,
                serviceFeeAmount: true,
                localTaxAmount: true,
                protectionAmount: true,
                totalAmount: true,
                commissionAmount: true,
                gatewayFeeAmount: true,
                organizerNetAmount: true,
                refundedAmount: true,
                pointsUsed: true,
                pointsEarned: true,
            },
        });
        const orderItems = await prisma.orderItem.findMany({
            where: { order: paidOrderWhere },
            select: {
                quantity: true,
                order: { select: { eventId: true } },
            },
        });
        const eventGroups = await prisma.order.groupBy({
            by: ['eventId'],
            where: paidOrderWhere,
            _count: { _all: true },
            _sum: {
                totalAmount: true,
                serviceFeeAmount: true,
                localTaxAmount: true,
                commissionAmount: true,
                gatewayFeeAmount: true,
                organizerNetAmount: true,
                refundedAmount: true,
            },
        });
        const dailyOrders = await prisma.order.findMany({
            where: paidOrderWhere,
            select: {
                paidAt: true,
                totalAmount: true,
                commissionAmount: true,
                serviceFeeAmount: true,
            },
            orderBy: { paidAt: 'asc' },
        });
        const refundGroups = await prisma.refund.groupBy({
            by: ['status'],
            where: refundWhere,
            _count: { _all: true },
            _sum: { amount: true },
        });
        const payoutGroups = await prisma.payout.groupBy({
            by: ['status'],
            where: payoutWhere,
            _count: { _all: true },
            _sum: { netAmount: true },
        });
        const ticketsSold = orderItems.reduce((sum, item) => sum + item.quantity, 0);
        const ticketsByEvent = new Map();
        for (const item of orderItems) {
            const eventId = item.order.eventId;
            ticketsByEvent.set(eventId, (ticketsByEvent.get(eventId) ?? 0) + item.quantity);
        }
        const eventGroupMap = new Map(eventGroups.map((group) => [group.eventId, group]));
        const eventRows = events.map((event) => {
            const group = eventGroupMap.get(event.id);
            return {
                eventId: event.id,
                title: event.title,
                status: event.status,
                startAt: event.startAt,
                organizerName: event.organizer.name,
                orders: group?._count._all ?? 0,
                ticketsSold: ticketsByEvent.get(event.id) ?? 0,
                grossRevenue: group?._sum.totalAmount ?? 0,
                serviceFeeAmount: group?._sum.serviceFeeAmount ?? 0,
                localTaxAmount: group?._sum.localTaxAmount ?? 0,
                commissionAmount: group?._sum.commissionAmount ?? 0,
                gatewayFeeAmount: group?._sum.gatewayFeeAmount ?? 0,
                organizerNetAmount: group?._sum.organizerNetAmount ?? 0,
                refundedOrderAmount: group?._sum.refundedAmount ?? 0,
            };
        }).sort((a, b) => b.grossRevenue - a.grossRevenue || a.title.localeCompare(b.title));
        const trendByDate = new Map();
        for (const order of dailyOrders) {
            if (!order.paidAt) continue;
            const key = order.paidAt.toISOString().slice(0, 10);
            const current = trendByDate.get(key) ?? { date: key, revenue: 0, orders: 0, commissionAmount: 0, serviceFeeAmount: 0 };
            current.revenue += order.totalAmount;
            current.orders += 1;
            current.commissionAmount += order.commissionAmount;
            current.serviceFeeAmount += order.serviceFeeAmount;
            trendByDate.set(key, current);
        }
        let dailyTrend = [...trendByDate.values()].sort((a, b) => a.date.localeCompare(b.date));
        if (input.from && input.to) {
            const rangeStart = new Date(input.from);
            rangeStart.setUTCHours(0, 0, 0, 0);
            const rangeEnd = new Date(input.to);
            rangeEnd.setUTCHours(0, 0, 0, 0);
            const dayCount = Math.floor((rangeEnd.getTime() - rangeStart.getTime()) / 86_400_000) + 1;
            if (dayCount > 0 && dayCount <= 92) {
                dailyTrend = Array.from({ length: dayCount }, (_, index) => {
                    const date = new Date(rangeStart);
                    date.setUTCDate(rangeStart.getUTCDate() + index);
                    const key = date.toISOString().slice(0, 10);
                    return trendByDate.get(key) ?? {
                        date: key,
                        revenue: 0,
                        orders: 0,
                        commissionAmount: 0,
                        serviceFeeAmount: 0,
                    };
                });
            }
        }
        const refundByStatus = Object.fromEntries(Object.values(RefundStatus).map((status) => [status, { count: 0, amount: 0 }]));
        for (const group of refundGroups) {
            refundByStatus[group.status] = {
                count: group._count._all,
                amount: group._sum.amount ?? 0,
            };
        }
        const payoutByStatus = Object.fromEntries(Object.values(PayoutStatus).map((status) => [status, { count: 0, amount: 0 }]));
        for (const group of payoutGroups) {
            payoutByStatus[group.status] = {
                count: group._count._all,
                amount: group._sum.netAmount ?? 0,
            };
        }
        const refundTotalAmount = Object.values(refundByStatus).reduce((sum, item) => sum + item.amount, 0);
        const refundPending = [RefundStatus.REQUESTED, RefundStatus.APPROVED, RefundStatus.PROCESSING]
            .reduce((sum, status) => sum + refundByStatus[status].count, 0);
        const payoutTotalNetAmount = Object.values(payoutByStatus).reduce((sum, item) => sum + item.amount, 0);
        const payoutPending = [PayoutStatus.REQUESTED, PayoutStatus.UNDER_REVIEW, PayoutStatus.APPROVED, PayoutStatus.PROCESSING]
            .reduce((sum, status) => ({
                count: sum.count + payoutByStatus[status].count,
                amount: sum.amount + payoutByStatus[status].amount,
            }), { count: 0, amount: 0 });
        const orderSums = orderAggregate._sum;
        const serviceFeeAmount = orderSums.serviceFeeAmount ?? 0;
        const commissionAmount = orderSums.commissionAmount ?? 0;
        const pointsSubsidyAmount = orderSums.pointsUsed ?? 0;
        const [
            pointEarnAgg,
            pointRedeemAgg,
            pointRefundAgg,
            pointReversalAgg,
            pointLedgerAgg,
            customerLiabilityAgg,
            pointTransactions,
        ] = await Promise.all([
            prisma.pointTransaction.aggregate({
                where: { type: 'EARN' },
                _count: { _all: true },
                _sum: { points: true },
            }),
            prisma.pointTransaction.aggregate({
                where: { type: 'REDEEM' },
                _count: { _all: true },
                _sum: { points: true },
            }),
            prisma.pointTransaction.aggregate({
                where: { type: 'REFUND' },
                _sum: { points: true },
            }),
            prisma.pointTransaction.aggregate({
                where: { type: 'EARN_REVERSAL' },
                _sum: { points: true },
            }),
            prisma.pointTransaction.aggregate({
                _sum: { points: true },
            }),
            prisma.user.aggregate({
                where: { role: { name: 'CUSTOMER' } },
                _sum: { pointBalance: true },
            }),
            prisma.pointTransaction.findMany({
                take: 50,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    type: true,
                    points: true,
                    balanceAfter: true,
                    note: true,
                    createdAt: true,
                    order: { select: { id: true, orderCode: true } },
                    user: { select: { id: true, fullName: true, email: true } },
                },
            }),
        ]);
        const pointsIssued = pointEarnAgg._sum.points ?? 0;
        const pointsRedeemed = Math.abs(pointRedeemAgg._sum.points ?? 0);
        const pointsReturnedOnRefund = pointRefundAgg._sum.points ?? 0;
        const pointsReversedOnRefund = Math.abs(pointReversalAgg._sum.points ?? 0);
        const ledgerNet = pointLedgerAgg._sum.points ?? 0;
        const customerPointLiability = customerLiabilityAgg._sum.pointBalance ?? 0;
        const platformGrossRevenue = commissionAmount + serviceFeeAmount;
        const platformNetRevenue = platformGrossRevenue - pointsSubsidyAmount;
        return {
            range: {
                from: input.from ? input.from.toISOString() : null,
                to: input.to ? input.to.toISOString() : null,
                eventId: input.eventId ?? null,
            },
            summary: {
                paidOrders: orderAggregate._count._all,
                ticketsSold,
                grossRevenue: orderSums.totalAmount ?? 0,
                subtotal: orderSums.subtotal ?? 0,
                discountAmount: orderSums.discountAmount ?? 0,
                serviceFeeAmount,
                localTaxAmount: orderSums.localTaxAmount ?? 0,
                protectionAmount: orderSums.protectionAmount ?? 0,
                commissionAmount,
                gatewayFeeAmount: orderSums.gatewayFeeAmount ?? 0,
                organizerNetAmount: orderSums.organizerNetAmount ?? 0,
                refundedOrderAmount: orderSums.refundedAmount ?? 0,
                platformRevenue: platformGrossRevenue,
                platformGrossRevenue,
                platformNetRevenue,
                pointsSubsidyAmount,
                pointsIssued,
                pointsIssuedOrders: pointEarnAgg._count._all,
                pointsRedeemed,
                pointsRedeemedOrders: pointRedeemAgg._count._all,
                pointsReturnedOnRefund,
                pointsReversedOnRefund,
                customerPointLiability,
                commissionBuffer: commissionAmount - pointsIssued,
                pointReconciliation: {
                    ledgerNet,
                    customerBalanceTotal: customerPointLiability,
                    matched: ledgerNet === customerPointLiability,
                },
            },
            pointTransactions,
            refunds: {
                totalAmount: refundTotalAmount,
                completedAmount: refundByStatus[RefundStatus.COMPLETED].amount,
                pendingCount: refundPending,
                totalCount: Object.values(refundByStatus).reduce((sum, item) => sum + item.count, 0),
                byStatus: refundByStatus,
            },
            payouts: {
                totalNetAmount: payoutTotalNetAmount,
                paidAmount: payoutByStatus[PayoutStatus.PAID].amount,
                pendingAmount: payoutPending.amount,
                pendingCount: payoutPending.count,
                totalCount: Object.values(payoutByStatus).reduce((sum, item) => sum + item.count, 0),
                byStatus: payoutByStatus,
            },
            events: eventRows,
            dailyTrend,
        };
    },
    async systemInfo() {
        let databaseStatus = 'up';
        try {
            await prisma.$queryRaw `SELECT 1`;
        }
        catch {
            databaseStatus = 'down';
        }
        const totalUsers = await prisma.user.count();
        const totalEvents = await prisma.event.count({ where: { deletedAt: null } });
        const totalOrders = await prisma.order.count();
        const totalPayments = await prisma.payment.count();
        const paymentGatewayConfigured = Boolean(env.MIDTRANS_SERVER_KEY && env.MIDTRANS_CLIENT_KEY);
        const emailConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
        return {
            application: {
                name: 'EventTixx',
                version: process.env.npm_package_version ?? '1.0.0',
                environment: env.NODE_ENV,
                timezone: 'Asia/Jakarta',
                apiPrefix: '/api/v1',
                appUrl: env.APP_URL,
            },
            database: {
                provider: 'PostgreSQL',
                status: databaseStatus,
            },
            paymentGateway: {
                provider: 'MIDTRANS',
                environment: env.MIDTRANS_IS_PRODUCTION ? 'production' : 'sandbox',
                configured: paymentGatewayConfigured,
                serverKeyConfigured: Boolean(env.MIDTRANS_SERVER_KEY),
                clientKeyConfigured: Boolean(env.MIDTRANS_CLIENT_KEY),
                webhookPath: '/api/v1/payments/midtrans/notification',
            },
            email: {
                configured: emailConfigured,
                from: env.MAIL_FROM,
                host: env.SMTP_HOST ?? null,
                port: env.SMTP_PORT,
            },
            counts: {
                users: totalUsers,
                events: totalEvents,
                orders: totalOrders,
                payments: totalPayments,
            },
        };
    },
    async listEmailLogs(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.type ? { type: input.type } : {}),
            ...(input.q
                ? {
                    OR: [
                        { toEmail: { contains: input.q, mode: 'insensitive' } },
                        { subject: { contains: input.q, mode: 'insensitive' } },
                        {
                            order: {
                                is: {
                                    orderCode: { contains: input.q, mode: 'insensitive' },
                                },
                            },
                        },
                    ],
                }
                : {}),
        };
        const [logs, total] = await Promise.all([
            prisma.emailLog.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                include: { order: { select: { orderCode: true } } },
            }),
            prisma.emailLog.count({ where }),
        ]);
        return pageResult(logs, total, input.page, input.limit);
    },
    async resendEmailLog(emailLogId) {
        const log = await prisma.emailLog.findUnique({
            where: { id: emailLogId },
        });
        if (!log) {
            throw new AppError('EMAIL_LOG_NOT_FOUND', 'Email log tidak ditemukan', 404);
        }
        if (log.type === 'TICKET' && log.orderId) {
            return sendTicketEmail(log.orderId, log.id);
        }
        if (log.type === 'VERIFY_EMAIL') {
            const user = await prisma.user.findUnique({
                where: { email: log.toEmail },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    emailVerifiedAt: true,
                },
            });
            if (!user || user.emailVerifiedAt) {
                throw new AppError('EMAIL_RESEND_NOT_AVAILABLE', 'Email verifikasi tidak tersedia untuk dikirim ulang', 409);
            }
            return sendVerificationEmail(user, createEmailVerificationToken(user));
        }
        throw new AppError('EMAIL_RESEND_NOT_SUPPORTED', 'Jenis email ini tidak mendukung pengiriman ulang', 409);
    },
    async listAuditLogs(input) {
        const where = {
            ...(input.action
                ? { action: { contains: input.action, mode: 'insensitive' } }
                : {}),
            ...(input.entity
                ? { entity: { contains: input.entity, mode: 'insensitive' } }
                : {}),
            ...(input.actorId ? { actorId: input.actorId } : {}),
            ...(input.from || input.to
                ? { createdAt: dateFilter(input.from, input.to) }
                : {}),
        };
        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                include: { actor: { select: { id: true, name: true, email: true } } },
            }),
            prisma.auditLog.count({ where }),
        ]);
        return pageResult(logs, total, input.page, input.limit);
    },
    async listRoles() {
        return prisma.role.findMany({
            orderBy: { id: 'asc' },
            include: {
                permissions: { include: { permission: true } },
                _count: { select: { users: true } },
            },
        });
    },
    async getRole(roleId) {
        const role = await prisma.role.findUnique({
            where: { id: roleId },
            include: {
                permissions: { include: { permission: true } },
                _count: { select: { users: true } },
            },
        });
        if (!role) {
            throw new AppError('ROLE_NOT_FOUND', 'Role tidak ditemukan', 404);
        }
        return role;
    },
    async updateRole(roleId, input) {
        const result = await prisma.$transaction(async (tx) => {
            const role = await tx.role.findUnique({ where: { id: roleId } });
            if (!role) {
                throw new AppError('ROLE_NOT_FOUND', 'Role tidak ditemukan', 404);
            }
            if (input.permissionCodes !== undefined) {
                const codes = [...new Set(input.permissionCodes)];
                const permissions = await tx.permission.findMany({
                    where: { code: { in: codes } },
                    select: { id: true },
                });
                if (permissions.length !== codes.length) {
                    throw new AppError('PERMISSION_NOT_FOUND', 'Satu atau beberapa permission tidak ditemukan', 404);
                }
                await tx.rolePermission.deleteMany({ where: { roleId } });
                if (permissions.length > 0) {
                    await tx.rolePermission.createMany({
                        data: permissions.map((permission) => ({
                            roleId,
                            permissionId: permission.id,
                        })),
                    });
                }
            }
            const include = {
                permissions: { include: { permission: true } },
                _count: { select: { users: true } },
            };
            const updated = input.description === undefined
                ? await tx.role.findUniqueOrThrow({
                    where: { id: roleId },
                    include,
                })
                : await tx.role.update({
                    where: { id: roleId },
                    data: { description: input.description },
                    include,
                });
            return updated;
        });
        invalidateRbacCache();
        return result;
    },
    async listPermissions() {
        return prisma.permission.findMany({
            orderBy: { code: 'asc' },
            include: {
                roles: { select: { role: { select: { id: true, name: true } } } },
            },
        });
    },
    async getPermission(permissionId) {
        const permission = await prisma.permission.findUnique({
            where: { id: permissionId },
            include: {
                roles: { select: { role: { select: { id: true, name: true } } } },
            },
        });
        if (!permission) {
            throw new AppError('PERMISSION_NOT_FOUND', 'Permission tidak ditemukan', 404);
        }
        return permission;
    },
    async createPermission(input) {
        const permission = await prisma.permission.create({ data: input });
        invalidateRbacCache();
        return permission;
    },
    async updatePermission(permissionId, input) {
        const permission = await prisma.permission.update({
            where: { id: permissionId },
            data: input,
        });
        invalidateRbacCache();
        return permission;
    },
    async deletePermission(permissionId) {
        await prisma.permission.delete({ where: { id: permissionId } });
        invalidateRbacCache();
    },
};
