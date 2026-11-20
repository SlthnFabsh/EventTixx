import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import { scanLimiter } from '../middlewares/rate-limit';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { gateController } from '../controller/gate.controller';
import {
  gateEventParamsSchema,
  scanManualSchema,
  scanTicketSchema,
} from '../modules/gate/gate.schemas';

export const gateRouter = Router();
gateRouter.use(authenticate, authorize('ticket.scan'));

gateRouter.get('/events', asyncHandler(gateController.listEvents));

gateRouter.post(
  '/scan',
  scanLimiter,
  validate({ body: scanTicketSchema }),
  asyncHandler(gateController.scan),
);

gateRouter.post(
  '/scan-manual',
  scanLimiter,
  validate({ body: scanManualSchema }),
  asyncHandler(gateController.scanManual),
);

gateRouter.get(
  '/events/:eventId/stats',
  validate({ params: gateEventParamsSchema }),
  asyncHandler(gateController.getEventStats),
);
