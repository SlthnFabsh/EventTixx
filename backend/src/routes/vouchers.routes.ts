import { Router } from 'express';
import { authenticate, authorize, optionalAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { vouchersController } from '../controller/vouchers.controller';
import {
  createVoucherSchema,
  updateVoucherSchema,
  validateVoucherSchema,
  voucherIdParamsSchema,
  voucherListQuerySchema,
} from '../modules/vouchers/vouchers.schemas';

export const vouchersRouter = Router();
export const voucherManagementRouter = Router();

vouchersRouter.post(
  '/validate',
  optionalAuth,
  validate({ body: validateVoucherSchema }),
  asyncHandler(vouchersController.validate),
);

voucherManagementRouter.use(authenticate);

voucherManagementRouter.get(
  '/',
  authorize('voucher.manage'),
  validate({ query: voucherListQuerySchema }),
  asyncHandler(vouchersController.list),
);

voucherManagementRouter.post(
  '/',
  authorize('voucher.manage'),
  validate({ body: createVoucherSchema }),
  asyncHandler(vouchersController.create),
);

voucherManagementRouter.get(
  '/:voucherId',
  authorize('voucher.manage'),
  validate({ params: voucherIdParamsSchema }),
  asyncHandler(vouchersController.get),
);

voucherManagementRouter.patch(
  '/:voucherId',
  authorize('voucher.manage'),
  validate({
    params: voucherIdParamsSchema,
    body: updateVoucherSchema,
  }),
  asyncHandler(vouchersController.update),
);

voucherManagementRouter.delete(
  '/:voucherId',
  authorize('voucher.manage'),
  validate({ params: voucherIdParamsSchema }),
  asyncHandler(vouchersController.deactivate),
);
