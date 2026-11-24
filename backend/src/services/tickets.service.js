import { OrderStatus, TicketStatus } from '@prisma/client';
import { sendTicketEmail } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';
import { assertOrderAccess } from '../modules/orders/order-access.js';
import { getTicketHistoryStatus } from '../modules/tickets/ticket-history.js';
export const ticketsService = {
    async getMine(userId) {
        const now = new Date();
        const tickets = await prisma.ticket.findMany({
            where: {
                order: {
                    is: {
                        userId,
                        status: OrderStatus.PAID,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                ticketCode: true,
                qrToken: true,
                holderName: true,
                status: true,
                usedAt: true,
                createdAt: true,
                event: {
                    select: {
                        title: true,
                        posterUrl: true,
                        venueName: true,
                        city: true,
                        startAt: true,
                    },
                },
                ticketCategory: { select: { name: true } },
                order: {
                    select: {
                        orderCode: true,
                        createdAt: true,
                    },
                },
            },
        });
        return tickets.map((ticket) => {
            const status = getTicketHistoryStatus(ticket.status, ticket.event.startAt, now);
            return {
                id: ticket.id,
                ticketCode: ticket.ticketCode,
                status,
                qrToken: status === 'ACTIVE' ? ticket.qrToken : null,
                holderName: ticket.holderName,
                usedAt: ticket.usedAt,
                createdAt: ticket.createdAt,
                category: ticket.ticketCategory.name,
                event: ticket.event,
                order: ticket.order,
            };
        });
    },
    async getByAccessToken(token) {
        const order = await prisma.order.findUnique({
            where: { accessToken: token },
            include: {
                event: { select: { title: true, venueName: true, startAt: true } },
                tickets: {
                    include: { ticketCategory: { select: { name: true } } },
                    orderBy: { createdAt: 'asc' },
                },
            },
        });
        if (!order || order.status !== OrderStatus.PAID) {
            throw new AppError('TICKETS_NOT_FOUND', 'Tiket tidak ditemukan', 404);
        }
        return {
            orderCode: order.orderCode,
            event: order.event,
            tickets: order.tickets.map((ticket) => ({
                ticketCode: ticket.ticketCode,
                qrToken: ticket.qrToken,
                status: ticket.status,
                category: ticket.ticketCategory.name,
            })),
        };
    },
    async resendEmail(actor, orderCode, accessToken) {
        const order = await prisma.order.findUnique({
            where: { orderCode },
            select: {
                id: true,
                userId: true,
                accessToken: true,
                status: true,
            },
        });
        if (!order) {
            throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
        }
        assertOrderAccess(order, actor, accessToken);
        if (order.status !== OrderStatus.PAID) {
            throw new AppError('ORDER_NOT_PAID', 'Email tiket hanya tersedia untuk order yang telah dibayar', 409);
        }
        return sendTicketEmail(order.id);
    },
};
