import { ok } from '../utils/response.js';
import { orderAccessQuerySchema, orderCodeParamsSchema } from '../modules/orders/orders.schemas.js';
import { paymentsService } from '../services/payments.service.js';
const getAccessToken = (req) => req.body.accessToken ??
    (typeof req.query.token === 'string' ? req.query.token : undefined);
export const paymentsController = {
    async handleWebhook(req, res) {
        ok(res, await paymentsService.handleWebhook(req.body), 'Notifikasi pembayaran diproses');
    },
    async createSnapTransaction(req, res) {
        const { orderCode } = orderCodeParamsSchema.parse(req.params);
        orderAccessQuerySchema.parse(req.query);
        const result = await paymentsService.createSnapTransaction(req.user, orderCode, getAccessToken(req));
        ok(res, result, 'Transaksi pembayaran berhasil dibuat');
    },
    async syncOrderStatus(req, res) {
        const { orderCode } = orderCodeParamsSchema.parse(req.params);
        orderAccessQuerySchema.parse(req.query);
        const result = await paymentsService.syncOrderStatus(req.user, orderCode, getAccessToken(req));
        ok(res, result, 'Status pembayaran disinkronkan');
    },
};
