import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { ordersService } from '../services/orders.service';

export const ordersController = {
  async create(req: Request, res: Response) {
    const order = await ordersService.create(req.user, req.body);
    ok(res, order, 'Order berhasil dibuat', 201);
  },
};
