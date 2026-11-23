import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { checkoutController } from '../controller/checkout.controller.js';

export const checkoutRouter = Router();
checkoutRouter.get('/pricing', asyncHandler(checkoutController.getPricing));
