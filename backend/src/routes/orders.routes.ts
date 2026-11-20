import { Router, type RequestHandler } from 'express';
import { optionalAuth } from '../middlewares/auth';
import { asyncHandler } from '../utils/async-handler';
import { guestOrderSchema, memberOrderSchema } from '../modules/orders/orders.schemas';
import { ordersController } from '../controller/orders.controller';

const validateOrder: RequestHandler = (req, _res, next) => {
  try {
    const schema = req.user ? memberOrderSchema : guestOrderSchema;
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const ordersRouter = Router();

ordersRouter.post(
  '/',
  optionalAuth,
  validateOrder,
  asyncHandler(ordersController.create),
);
