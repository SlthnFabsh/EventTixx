import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';

const getSettings = async (client = prisma) => {
    const settings = await client.checkoutPricingSetting.findUnique({
        where: { id: 1 },
    });
    if (!settings) {
        throw new AppError('CHECKOUT_PRICING_NOT_CONFIGURED', 'Pengaturan harga checkout belum tersedia', 503);
    }
    return settings;
};

const auditSettings = (settings) => ({
    serviceFeeRateBps: settings.serviceFeeRateBps,
    localTaxRateBps: settings.localTaxRateBps,
    taxBasis: settings.taxBasis,
    protectionEnabled: settings.protectionEnabled,
    protectionAmount: settings.protectionAmount,
});

export const checkoutPricingSettingsService = {
    get: () => getSettings(),

    async update(actorId, input) {
        return prisma.$transaction(async (tx) => {
            const previous = await getSettings(tx);
            const updated = await tx.checkoutPricingSetting.update({
                where: { id: 1 },
                data: input,
            });
            await tx.auditLog.create({
                data: {
                    actorId,
                    action: 'CHECKOUT_PRICING_UPDATED',
                    entity: 'checkout_pricing_settings',
                    entityId: '1',
                    metadata: {
                        before: auditSettings(previous),
                        after: auditSettings(updated),
                    },
                },
            });
            return updated;
        });
    },
};
