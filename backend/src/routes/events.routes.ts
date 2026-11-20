import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { eventsController } from '../controller/events.controller';
import {
  assignStaffSchema,
  createCategorySchema,
  createEventSchema,
  eventCategoryParamsSchema,
  eventIdParamsSchema,
  eventStaffParamsSchema,
  updateCategorySchema,
  updateEventSchema,
} from '../modules/events/events.schemas';

export const eventsManagementRouter = Router();
eventsManagementRouter.use(authenticate);

eventsManagementRouter.get(
  '/',
  authorize('event.create'),
  asyncHandler(eventsController.list),
);

eventsManagementRouter.post(
  '/',
  authorize('event.create'),
  validate({ body: createEventSchema }),
  asyncHandler(eventsController.create),
);

eventsManagementRouter.get(
  '/:eventId/categories',
  authorize('ticket_category.manage'),
  validate({ params: eventIdParamsSchema }),
  asyncHandler(eventsController.listCategories),
);

eventsManagementRouter.post(
  '/:eventId/categories',
  authorize('ticket_category.manage'),
  validate({ params: eventIdParamsSchema, body: createCategorySchema }),
  asyncHandler(eventsController.createCategory),
);

eventsManagementRouter.patch(
  '/:eventId/categories/:categoryId',
  authorize('ticket_category.manage'),
  validate({ params: eventCategoryParamsSchema, body: updateCategorySchema }),
  asyncHandler(eventsController.updateCategory),
);

eventsManagementRouter.delete(
  '/:eventId/categories/:categoryId',
  authorize('ticket_category.manage'),
  validate({ params: eventCategoryParamsSchema }),
  asyncHandler(eventsController.deactivateCategory),
);

eventsManagementRouter.post(
  '/:eventId/staff',
  authorize('event.update'),
  validate({ params: eventIdParamsSchema, body: assignStaffSchema }),
  asyncHandler(eventsController.assignGateOfficer),
);

eventsManagementRouter.delete(
  '/:eventId/staff/:userId',
  authorize('event.update'),
  validate({ params: eventStaffParamsSchema }),
  asyncHandler(eventsController.unassignGateOfficer),
);

eventsManagementRouter.get(
  '/:eventId',
  authorize('event.update'),
  validate({ params: eventIdParamsSchema }),
  asyncHandler(eventsController.get),
);

eventsManagementRouter.patch(
  '/:eventId',
  authorize('event.update'),
  validate({ params: eventIdParamsSchema, body: updateEventSchema }),
  asyncHandler(eventsController.update),
);

eventsManagementRouter.delete(
  '/:eventId',
  authorize('event.delete'),
  validate({ params: eventIdParamsSchema }),
  asyncHandler(eventsController.remove),
);
