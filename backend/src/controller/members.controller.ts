import type { Request, Response } from 'express';
import { AppError } from '../utils/app-error';
import { ok } from '../utils/response';
import { membersService } from '../services/members.service';
import { memberOrderParamsSchema, paginationQuerySchema } from '../modules/members/members.schemas';

export const membersController = {
  async listOrders(req: Request, res: Response) {
    const paging = paginationQuerySchema.parse(req.query);
    ok(res, await membersService.listOrders(req.user!, paging));
  },
  async getOrder(req: Request, res: Response) {
    const { code } = memberOrderParamsSchema.parse(req.params);
    const order = await membersService.getOrder(req.user!, code);
    if (!order) {
      throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
    }
    ok(res, order);
  },
  async listTickets(req: Request, res: Response) {
    const paging = paginationQuerySchema.parse(req.query);
    ok(res, await membersService.listTickets(req.user!, paging));
  },
  async getPoints(req: Request, res: Response) {
    const paging = paginationQuerySchema.parse(req.query);
    ok(res, await membersService.getPoints(req.user!, paging));
  },
};
