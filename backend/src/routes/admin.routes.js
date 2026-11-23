import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.js';
import { requireSuperAdmin } from '../middlewares/super-admin.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../utils/async-handler.js';
import { adminController } from '../controller/admin.controller.js';
import { checkoutController } from '../controller/checkout.controller.js';
import { adminOrderParamsSchema, adminOrdersQuerySchema, auditLogsQuerySchema, createPermissionSchema, emailLogParamsSchema, emailLogsQuerySchema, permissionIdParamsSchema, roleIdParamsSchema, updatePermissionSchema, updateRoleSchema, } from '../modules/admin/admin.schemas.js';
export const adminRouter = Router();
adminRouter.use(authenticate, requireSuperAdmin);
adminRouter.get('/checkout-pricing', asyncHandler(checkoutController.getAdminPricing));
adminRouter.patch('/checkout-pricing', asyncHandler(checkoutController.updateAdminPricing));
adminRouter.get('/orders', authorize('order.view_all'), validate({ query: adminOrdersQuerySchema }), asyncHandler(adminController.listOrders));
adminRouter.get('/orders/:id', authorize('order.view_all'), validate({ params: adminOrderParamsSchema }), asyncHandler(adminController.getOrder));
adminRouter.get('/dashboard', authorize('report.view_all'), asyncHandler(adminController.dashboard));
adminRouter.get('/email-logs', authorize('report.view_all'), validate({ query: emailLogsQuerySchema }), asyncHandler(adminController.listEmailLogs));
adminRouter.post('/email-logs/:emailLogId/resend', authorize('report.view_all'), validate({ params: emailLogParamsSchema }), asyncHandler(adminController.resendEmailLog));
adminRouter.get('/audit-logs', authorize('audit_log.view'), validate({ query: auditLogsQuerySchema }), asyncHandler(adminController.listAuditLogs));
adminRouter.get('/roles', authorize('role.manage'), asyncHandler(adminController.listRoles));
adminRouter.get('/roles/:roleId', authorize('role.manage'), validate({ params: roleIdParamsSchema }), asyncHandler(adminController.getRole));
adminRouter.patch('/roles/:roleId', authorize('role.manage'), validate({ params: roleIdParamsSchema, body: updateRoleSchema }), asyncHandler(adminController.updateRole));
adminRouter.get('/permissions', authorize('permission.manage'), asyncHandler(adminController.listPermissions));
adminRouter.post('/permissions', authorize('permission.manage'), validate({ body: createPermissionSchema }), asyncHandler(adminController.createPermission));
adminRouter.get('/permissions/:permissionId', authorize('permission.manage'), validate({ params: permissionIdParamsSchema }), asyncHandler(adminController.getPermission));
adminRouter.patch('/permissions/:permissionId', authorize('permission.manage'), validate({
    params: permissionIdParamsSchema,
    body: updatePermissionSchema,
}), asyncHandler(adminController.updatePermission));
adminRouter.delete('/permissions/:permissionId', authorize('permission.manage'), validate({ params: permissionIdParamsSchema }), asyncHandler(adminController.deletePermission));
