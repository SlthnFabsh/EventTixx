import { ok } from '../utils/response.js';
import { orderCodeParamsSchema } from '../modules/orders/orders.schemas.js';
import { ticketsService } from '../services/tickets.service.js';
import { ticketTokenQuerySchema } from '../modules/tickets/tickets.schemas.js';
export const ticketsController = {
    async getMine(req, res) {
        ok(res, await ticketsService.getMine(req.user.id), 'Riwayat tiket berhasil diambil');
    },
    async getByToken(req, res) {
        const { token } = ticketTokenQuerySchema.parse(req.query);
        ok(res, await ticketsService.getByAccessToken(token), 'Tiket berhasil diambil');
    },
    async resendEmail(req, res) {
        const { orderCode } = orderCodeParamsSchema.parse(req.params);
        const accessToken = req.body.accessToken ??
            (typeof req.query.token === 'string' ? req.query.token : undefined);
        const result = await ticketsService.resendEmail(req.user, orderCode, accessToken);
        ok(res, result, result.sent
            ? 'Email tiket berhasil dikirim'
            : 'Email tiket belum berhasil dikirim', result.sent ? 200 : 202);
    },
};
