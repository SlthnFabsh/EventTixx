import { ok } from '../utils/response.js';
import { activationPaymentParamsSchema, eventActivationPaymentsQuerySchema, eventActivationPricingSchema } from '../modules/admin/event-activation.schemas.js';
import { eventIdParamsSchema, eventQuotaChangeSchema } from '../modules/events/events.schemas.js';
import { eventActivationService } from '../services/event-activation.service.js';

export const eventActivationController = {
    async quote(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        ok(res, await eventActivationService.quote(req.user, eventId));
    },
    async createInitialInvoice(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        ok(res, await eventActivationService.createInitialInvoice(req.user, eventId), 'Invoice aktivasi dibuat', 201);
    },
    async createQuotaChange(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const input = eventQuotaChangeSchema.parse(req.body);
        ok(res, await eventActivationService.createQuotaChange(req.user, eventId, input), 'Perubahan kuota diproses', 201);
    },
    async getPayment(req, res) {
        const { paymentId } = activationPaymentParamsSchema.parse(req.params);
        ok(res, await eventActivationService.getPayment(req.user, paymentId));
    },
    async startPayment(req, res) {
        const { paymentId } = activationPaymentParamsSchema.parse(req.params);
        ok(res, await eventActivationService.startPayment(req.user, paymentId), 'Transaksi aktivasi disiapkan');
    },
    async syncPayment(req, res) {
        const { paymentId } = activationPaymentParamsSchema.parse(req.params);
        ok(res, await eventActivationService.syncPayment(req.user, paymentId), 'Status pembayaran aktivasi disinkronkan');
    },
    async getAdminPricing(_req, res) {
        ok(res, await eventActivationService.getAdminPricing());
    },
    async updateAdminPricing(req, res) {
        const input = eventActivationPricingSchema.parse(req.body);
        ok(res, await eventActivationService.updateAdminPricing(req.user.id, input), 'Harga aktivasi berhasil diperbarui');
    },
    async listAdminPayments(req, res) {
        const input = eventActivationPaymentsQuerySchema.parse(req.query);
        ok(res, await eventActivationService.listAdminPayments(input));
    },
};
