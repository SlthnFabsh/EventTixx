import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { publicEventParamsSchema } from '../modules/events/catalog.schemas';
import { catalogController } from '../controller/catalog.controller';

export const publicEventsRouter = Router();

publicEventsRouter.get(
  '/',
  asyncHandler(catalogController.list),
);

publicEventsRouter.get(
  '/:slug',
  validate({ params: publicEventParamsSchema }),
  asyncHandler(catalogController.getBySlug),
);
