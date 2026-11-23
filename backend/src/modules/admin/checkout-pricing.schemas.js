import { TaxBasis } from '@prisma/client';
import { z } from 'zod';

const checkoutPricingFields = {
    serviceFeeRateBps: z.number().int().min(0).max(10_000),
    localTaxRateBps: z.number().int().min(0).max(10_000),
    taxBasis: z.nativeEnum(TaxBasis),
    protectionEnabled: z.boolean(),
    protectionAmount: z.number().int().min(0).max(2_147_483_647),
};

export const updateCheckoutPricingSchema = z
    .object(checkoutPricingFields)
    .partial()
    .refine((settings) => Object.keys(settings).length > 0, 'Minimal satu pengaturan harus diisi');
