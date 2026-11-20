import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth';
import { requireSuperAdmin } from '../middlewares/super-admin';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { usersController } from '../controller/users.controller';
import {
  createStaffSchema,
  listUsersQuerySchema,
  updateAdminUserSchema,
  userIdParamsSchema,
} from '../modules/admin/users.schemas';

export const adminUsersRouter = Router();
adminUsersRouter.use(authenticate, requireSuperAdmin);

adminUsersRouter.post(
  '/',
  authorize('user.manage'),
  validate({ body: createStaffSchema }),
  asyncHandler(usersController.create),
);

adminUsersRouter.get(
  '/',
  authorize('user.manage'),
  validate({ query: listUsersQuerySchema }),
  asyncHandler(usersController.list),
);

adminUsersRouter.get(
  '/:userId',
  authorize('user.manage'),
  validate({ params: userIdParamsSchema }),
  asyncHandler(usersController.get),
);

adminUsersRouter.patch(
  '/:userId',
  authorize('user.manage'),
  validate({ params: userIdParamsSchema, body: updateAdminUserSchema }),
  asyncHandler(usersController.update),
);

adminUsersRouter.delete(
  '/:userId',
  authorize('user.manage'),
  validate({ params: userIdParamsSchema }),
  asyncHandler(usersController.suspend),
);
