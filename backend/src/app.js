import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { ensureUploadDirs, uploadsRoot } from './lib/uploads.js';
import { corsMiddleware } from './middlewares/cors.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { apiLimiter } from './middlewares/rate-limit.js';
import { authRouter } from './routes/auth.routes.js';
import { authController } from './controller/auth.controller.js';
import { adminUsersRouter } from './routes/users.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { authenticate } from './middlewares/auth.js';
import { validate } from './middlewares/validate.js';
import { updateMeSchema } from './modules/auth/auth.schemas.js';
import { AppError } from './utils/app-error.js';
import { asyncHandler } from './utils/async-handler.js';
import { ok } from './utils/response.js';
import { eventsManagementRouter, gateOfficerManagementRouter } from './routes/events.routes.js';
import { publicEventsRouter } from './routes/catalog.routes.js';
import { ordersRouter } from './routes/orders.routes.js';
import { orderPaymentsRouter, paymentsRouter, } from './routes/payments.routes.js';
import { orderTicketsRouter, ticketsRouter, } from './routes/tickets.routes.js';
import { membersRouter } from './routes/members.routes.js';
import { voucherManagementRouter, vouchersRouter, } from './routes/vouchers.routes.js';
import { gateRouter } from './routes/gate.routes.js';
import { checkoutRouter } from './routes/checkout.routes.js';
import { adminOrganizersRouter, organizerApplicationRouter, organizerManagementRouter, } from './routes/organizers.routes.js';
import { adminEventsRouter } from './routes/admin-events.routes.js';
import { adminPayoutsRouter, financeManagementRouter, } from './routes/finance.routes.js';
import { adminRefundsRouter, orderRefundsRouter, } from './routes/refunds.routes.js';
export const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(corsMiddleware);
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    skip: () => env.NODE_ENV === 'test',
}));
ensureUploadDirs();
app.use('/uploads', express.static(uploadsRoot, { maxAge: '7d' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
// Rate limit umum pada seluruh prefix /api
app.use('/api', apiLimiter);
app.get('/', (_req, res) => {
    ok(res, { service: 'EventTixx API', version: 'v1' }, 'EventTixx API is running');
});
app.get('/api/v1/health', asyncHandler(async (_req, res) => {
    try {
        await prisma.$queryRaw `SELECT 1`;
        ok(res, { db: 'up' });
    }
    catch (error) {
        console.error('Health check failed:', error instanceof Error ? error.message : String(error));
        throw new AppError('DB_DOWN', 'Database connection failed', 503);
    }
}));
// Auth & Profil
app.use('/api/v1/auth', authRouter);
// Alias /api/v1/me sesuai GUIDE §3.1
app.get('/api/v1/me', authenticate, asyncHandler(authController.getMe));
app.patch('/api/v1/me', authenticate, validate({ body: updateMeSchema }), asyncHandler(authController.updateMe));
// Admin staff management
app.use('/api/v1/admin/users', adminUsersRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/admin/organizers', adminOrganizersRouter);
app.use('/api/v1/admin/events', adminEventsRouter);
app.use('/api/v1/admin/payouts', adminPayoutsRouter);
app.use('/api/v1/admin/refunds', adminRefundsRouter);
app.use('/api/v1/organizers', organizerApplicationRouter);
app.use('/api/v1/manage/organizer', organizerManagementRouter);
app.use('/api/v1/manage/finance', financeManagementRouter);
app.use('/api/v1/events', publicEventsRouter);
app.use('/api/v1/checkout', checkoutRouter);
app.use('/api/v1/manage/events', eventsManagementRouter);
app.use('/api/v1/manage/gate-officers', gateOfficerManagementRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/orders', orderRefundsRouter);
app.use('/api/v1/orders', orderPaymentsRouter);
app.use('/api/v1/orders', orderTicketsRouter);
app.use('/api/v1/payments', paymentsRouter);
app.use('/api/v1/tickets', ticketsRouter);
app.use('/api/v1/me', membersRouter);
app.use('/api/v1/vouchers', vouchersRouter);
app.use('/api/v1/manage/vouchers', voucherManagementRouter);
app.use('/api/v1/gate', gateRouter);
app.use(notFoundHandler);
app.use(errorHandler);
