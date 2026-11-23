import { ok } from '../utils/response.js';
import { updateCheckoutPricingSchema } from '../modules/admin/checkout-pricing.schemas.js';
import { checkoutPricingSettingsService } from '../services/checkout-pricing-settings.service.js';

export const checkoutController = {
    async getPricing(_req, res) {
        ok(res, await checkoutPricingSettingsService.get());
    },

    async getAdminPricing(_req, res) {
        ok(res, await checkoutPricingSettingsService.get());
    },

    async updateAdminPricing(req, res) {
        const input = updateCheckoutPricingSchema.parse(req.body);
        const settings = await checkoutPricingSettingsService.update(req.user.id, input);
        ok(res, settings, 'Pengaturan harga checkout berhasil diperbarui');
    },
};
