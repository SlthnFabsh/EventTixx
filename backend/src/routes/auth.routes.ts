import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { authLimiter } from '../middlewares/rate-limit';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/async-handler';
import { authController } from '../controller/auth.controller';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  updateMeSchema,
  verifyEmailSchema,
} from '../modules/auth/auth.schemas';

export const authRouter = Router();

authRouter.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(authController.register),
);

authRouter.post(
  '/verify-email',
  authLimiter,
  validate({ body: verifyEmailSchema }),
  asyncHandler(authController.verifyEmail),
);

authRouter.post(
  '/resend-verification',
  authLimiter,
  authenticate,
  asyncHandler(authController.resendVerificationEmail),
);

authRouter.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(authController.login),
);

authRouter.post(
  '/refresh',
  validate({ body: refreshSchema }),
  asyncHandler(authController.refresh),
);

authRouter.post('/logout', asyncHandler(authController.logout));

authRouter.get('/me', authenticate, asyncHandler(authController.getMe));

authRouter.patch(
  '/me',
  authenticate,
  validate({ body: updateMeSchema }),
  asyncHandler(authController.updateMe),
);
