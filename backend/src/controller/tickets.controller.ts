import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { orderCodeParamsSchema } from '../modules/orders/orders.schemas';
import { ticketsService } from '../services/tickets.service';
import { ticketTokenQuerySchema } from '../modules/tickets/tickets.schemas';

export const ticketsController = {
  async getByToken(req: Request, res: Response) {
    const { token } = ticketTokenQuerySchema.parse(req.query);
    ok(res, await ticketsService.getByAccessToken(token), 'Tiket berhasil diambil');
  },

  async resendEmail(req: Request, res: Response) {
    const { orderCode } = orderCodeParamsSchema.parse(req.params);
    const accessToken =
      req.body.accessToken ??
      (typeof req.query.token === 'string' ? req.query.token : undefined);
    const result = await ticketsService.resendEmail(
      req.user,
      orderCode,
      accessToken,
    );
    ok(
      res,
      result,
      result.sent
        ? 'Email tiket berhasil dikirim'
        : 'Email tiket belum berhasil dikirim',
      result.sent ? 200 : 202,
    );
  },
};
