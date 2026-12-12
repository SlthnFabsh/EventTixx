import { PayoutStatus } from '@prisma/client';
import { z } from 'zod';
const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
};
export const financeSummaryQuerySchema = z.object({
    eventId: z.string().uuid().optional(),
});
export const payoutIdParamsSchema = z.object({
    payoutId: z.string().uuid(),
});
export const requestPayoutSchema = z.object({
    eventId: z.string().uuid(),
    notes: z.string().trim().max(500).nullable().optional(),
});
export const adminPayoutsQuerySchema = z.object({
    ...pagination,
    status: z.nativeEnum(PayoutStatus).optional(),
    organizerId: z.string().uuid().optional(),
    eventId: z.string().uuid().optional(),
    q: z.string().trim().min(1).max(100).optional(),
});
export const rejectPayoutSchema = z.object({
    reason: z.string().trim().min(5, 'Alasan penolakan minimal 5 karakter').max(500),
});
export const markPayoutPaidSchema = z.object({
    providerRef: z.string().trim().min(3, 'Referensi transfer minimal 3 karakter').max(100),
    notes: z.string().trim().max(500).nullable().optional(),
});
