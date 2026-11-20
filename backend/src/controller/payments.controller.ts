import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { orderAccessQuerySchema, orderCodeParamsSchema } from '../modules/orders/orders.schemas';
import { paymentsService } from '../services/payments.service';

const getAccessToken = (req: Request) =>
  req.body.accessToken ??
  (typeof req.query.token === 'string' ? req.query.token : undefined);

export const paymentsController = {
  async handleWebhook(req: Request, res: Response) {
    ok(
      res,
      await paymentsService.handleWebhook(req.body),
      'Notifikasi pembayaran diproses',
    );
  },

  async createSnapTransaction(req: Request, res: Response) {
    const { orderCode } = orderCodeParamsSchema.parse(req.params);
    orderAccessQuerySchema.parse(req.query);
    const result = await paymentsService.createSnapTransaction(
      req.user,
      orderCode,
      getAccessToken(req),
    );
    ok(res, result, 'Transaksi pembayaran berhasil dibuat');
  },

  async syncOrderStatus(req: Request, res: Response) {
    const { orderCode } = orderCodeParamsSchema.parse(req.params);
    orderAccessQuerySchema.parse(req.query);
    const result = await paymentsService.syncOrderStatus(
      req.user,
      orderCode,
      getAccessToken(req),
    );
    ok(res, result, 'Status pembayaran disinkronkan');
  },
};
