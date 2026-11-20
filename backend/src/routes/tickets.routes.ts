import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { optionalAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  orderAccessQuerySchema,
  orderAccessSchema,
  orderCodeParamsSchema,
} from '../modules/orders/orders.schemas';
import { ticketTokenQuerySchema } from '../modules/tickets/tickets.schemas';
import { ticketsController } from '../controller/tickets.controller';

export const ticketsRouter = Router();
export const orderTicketsRouter = Router();

ticketsRouter.get(
  '/by-token',
  validate({ query: ticketTokenQuerySchema }),
  asyncHandler(ticketsController.getByToken),
);

orderTicketsRouter.post(
  '/:orderCode/resend-email',
  optionalAuth,
  validate({
    params: orderCodeParamsSchema,
    body: orderAccessSchema,
    query: orderAccessQuerySchema,
  }),
  asyncHandler(ticketsController.resendEmail),
);
