import { TicketStatus } from '@prisma/client';

export const getTicketHistoryStatus = (ticketStatus, eventStartAt, now = new Date()) => {
    if (ticketStatus === TicketStatus.USED) {
        return 'USED';
    }
    if (ticketStatus === TicketStatus.CANCELLED) {
        return 'CANCELLED';
    }
    if (eventStartAt <= now) {
        return 'EXPIRED';
    }
    return 'ACTIVE';
};
