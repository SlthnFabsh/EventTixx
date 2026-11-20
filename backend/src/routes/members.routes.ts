import { RoleName } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { AppError } from '../utils/app-error';
import { asyncHandler } from '../utils/async-handler';
import {
  memberOrderParamsSchema,
  paginationQuerySchema,
} from '../modules/members/members.schemas';
import { membersController } from '../controller/members.controller';

const requireCustomer: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== RoleName.CUSTOMER) {
    next(
      new AppError(
        'CUSTOMER_ACCOUNT_REQUIRED',
        'Fitur ini hanya tersedia untuk akun Customer',
        403,
      ),
    );
    return;
  }
  next();
};

export const membersRouter = Router();
membersRouter.use(authenticate, requireCustomer);

membersRouter.get(
  '/orders',
  validate({ query: paginationQuerySchema }),
  asyncHandler(membersController.listOrders),
);

membersRouter.get(
  '/orders/:code',
  validate({ params: memberOrderParamsSchema }),
  asyncHandler(membersController.getOrder),
);

membersRouter.get(
  '/tickets',
  validate({ query: paginationQuerySchema }),
  asyncHandler(membersController.listTickets),
);

membersRouter.get(
  '/points',
  validate({ query: paginationQuerySchema }),
  asyncHandler(membersController.getPoints),
);
