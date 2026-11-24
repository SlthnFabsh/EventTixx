import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { authenticate, optionalAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { orderAccessQuerySchema, orderAccessSchema, orderCodeParamsSchema, } from '../modules/orders/orders.schemas.js';
import { ticketTokenQuerySchema } from '../modules/tickets/tickets.schemas.js';
import { ticketsController } from '../controller/tickets.controller.js';
export const ticketsRouter = Router();
export const orderTicketsRouter = Router();
ticketsRouter.get('/mine', authenticate, asyncHandler(ticketsController.getMine));
ticketsRouter.get('/by-token', validate({ query: ticketTokenQuerySchema }), asyncHandler(ticketsController.getByToken));
orderTicketsRouter.post('/:orderCode/resend-email', optionalAuth, validate({
    params: orderCodeParamsSchema,
    body: orderAccessSchema,
    query: orderAccessQuerySchema,
}), asyncHandler(ticketsController.resendEmail));
