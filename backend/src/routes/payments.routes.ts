import { Router } from 'express';
import { optionalAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import {
  orderAccessQuerySchema,
  orderAccessSchema,
  orderCodeParamsSchema,
} from '../modules/orders/orders.schemas';
import { midtransNotificationSchema } from '../modules/payments/payments.schemas';
import { paymentsController } from '../controller/payments.controller';

export const paymentsRouter = Router();
export const orderPaymentsRouter = Router();

paymentsRouter.post(
  '/midtrans/notification',
  validate({ body: midtransNotificationSchema }),
  asyncHandler(paymentsController.handleWebhook),
);

orderPaymentsRouter.post(
  '/:orderCode/pay',
  optionalAuth,
  validate({
    params: orderCodeParamsSchema,
    body: orderAccessSchema,
    query: orderAccessQuerySchema,
  }),
  asyncHandler(paymentsController.createSnapTransaction),
);

orderPaymentsRouter.post(
  '/:orderCode/sync',
  optionalAuth,
  validate({
    params: orderCodeParamsSchema,
    body: orderAccessSchema,
    query: orderAccessQuerySchema,
  }),
  asyncHandler(paymentsController.syncOrderStatus),
);
