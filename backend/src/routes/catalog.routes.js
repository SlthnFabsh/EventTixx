import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { publicEventParamsSchema } from '../modules/events/catalog.schemas.js';
import { catalogController } from '../controller/catalog.controller.js';
export const publicEventsRouter = Router();
publicEventsRouter.get('/', asyncHandler(catalogController.list));
publicEventsRouter.get('/:slug', validate({ params: publicEventParamsSchema }), asyncHandler(catalogController.getBySlug));
