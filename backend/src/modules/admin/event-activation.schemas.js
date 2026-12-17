import { z } from 'zod';

export const eventActivationPricingSchema = z
    .object({
    gateActivationFee: z.number().int().min(0).max(100_000_000),
    freeGateAccounts: z.number().int().min(0).max(1000),
    additionalGateFee: z.number().int().min(0).max(100_000_000),
    ticketPackages: z.array(z.object({
        id: z.string().min(1),
        price: z.number().int().min(0).max(100_000_000),
    })).length(6),
})
    .strict();

export const eventActivationPaymentsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    status: z.enum(['PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED']).optional(),
    q: z.string().trim().min(1).max(100).optional(),
});

export const activationPaymentParamsSchema = z.object({
    paymentId: z.string().uuid(),
});

export const quotaChangeParamsSchema = z.object({
    eventId: z.string().uuid(),
});
