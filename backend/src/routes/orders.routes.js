import { Router } from 'express';
import { optionalAuth } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/async-handler.js';
import { guestOrderSchema, memberOrderSchema } from '../modules/orders/orders.schemas.js';
import { ordersController } from '../controller/orders.controller.js';
const validateOrder = (req, _res, next) => {
    try {
        const schema = req.user ? memberOrderSchema : guestOrderSchema;
        req.body = schema.parse(req.body);
        next();
    }
    catch (error) {
        next(error);
    }
};
export const ordersRouter = Router();
ordersRouter.post('/', optionalAuth, validateOrder, asyncHandler(ordersController.create));
