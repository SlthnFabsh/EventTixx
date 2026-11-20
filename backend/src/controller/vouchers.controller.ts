import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { vouchersService } from '../services/vouchers.service';
import {
  createVoucherSchema,
  updateVoucherSchema,
  validateVoucherSchema,
  voucherIdParamsSchema,
  voucherListQuerySchema,
} from '../modules/vouchers/vouchers.schemas';

export const vouchersController = {
  async validate(req: Request, res: Response) {
    ok(
      res,
      await vouchersService.validate(
        req.user,
        validateVoucherSchema.parse(req.body),
      ),
      'Voucher valid',
    );
  },
  async list(req: Request, res: Response) {
    const query = voucherListQuerySchema.parse(req.query);
    ok(res, await vouchersService.list(req.user!, query));
  },
  async create(req: Request, res: Response) {
    const voucher = await vouchersService.create(
      req.user!,
      createVoucherSchema.parse(req.body),
    );
    ok(res, voucher, 'Voucher berhasil dibuat', 201);
  },
  async get(req: Request, res: Response) {
    const { voucherId } = voucherIdParamsSchema.parse(req.params);
    ok(res, await vouchersService.get(req.user!, voucherId));
  },
  async update(req: Request, res: Response) {
    const { voucherId } = voucherIdParamsSchema.parse(req.params);
    const voucher = await vouchersService.update(
      req.user!,
      voucherId,
      updateVoucherSchema.parse(req.body),
    );
    ok(res, voucher, 'Voucher berhasil diperbarui');
  },
  async deactivate(req: Request, res: Response) {
    const { voucherId } = voucherIdParamsSchema.parse(req.params);
    ok(
      res,
      await vouchersService.deactivate(req.user!, voucherId),
      'Voucher dinonaktifkan',
    );
  },
};
