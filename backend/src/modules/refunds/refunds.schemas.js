import { z } from 'zod';
import { RefundStatus } from '@prisma/client';
const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
};
export const refundIdParamsSchema = z.object({
    refundId: z.string().uuid(),
});
export const orderRefundParamsSchema = z.object({
    orderId: z.string().uuid(),
});
export const requestRefundSchema = z.object({
    reason: z.string().trim().max(500).nullable().optional(),
});
export const adminRefundsQuerySchema = z.object({
    ...pagination,
    status: z.nativeEnum(RefundStatus).optional(),
    organizerId: z.string().uuid().optional(),
    eventId: z.string().uuid().optional(),
    q: z.string().trim().min(1).max(100).optional(),
});
export const rejectRefundSchema = z.object({
    reason: z.string().trim().min(5, 'Alasan penolakan minimal 5 karakter').max(500),
});
