import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { adminService } from '../services/admin.service';
import {
  adminOrderParamsSchema,
  adminOrdersQuerySchema,
  auditLogsQuerySchema,
  createPermissionSchema,
  emailLogParamsSchema,
  emailLogsQuerySchema,
  permissionIdParamsSchema,
  roleIdParamsSchema,
  updatePermissionSchema,
  updateRoleSchema,
} from '../modules/admin/admin.schemas';

export const adminController = {
  async listOrders(req: Request, res: Response) {
    const result = await adminService.listOrders(
      adminOrdersQuerySchema.parse(req.query),
    );
    ok(res, result);
  },

  async getOrder(req: Request, res: Response) {
    const { id } = adminOrderParamsSchema.parse(req.params);
    ok(res, await adminService.getOrder(id));
  },

  async dashboard(_req: Request, res: Response) {
    ok(res, await adminService.dashboard());
  },

  async listEmailLogs(req: Request, res: Response) {
    const result = await adminService.listEmailLogs(
      emailLogsQuerySchema.parse(req.query),
    );
    ok(res, result);
  },

  async resendEmailLog(req: Request, res: Response) {
    const { emailLogId } = emailLogParamsSchema.parse(req.params);
    const result = await adminService.resendEmailLog(emailLogId);
    ok(
      res,
      result,
      result.sent
        ? 'Email berhasil dikirim ulang'
        : 'Email belum berhasil dikirim ulang',
      result.sent ? 200 : 202,
    );
  },

  async listAuditLogs(req: Request, res: Response) {
    ok(
      res,
      await adminService.listAuditLogs(
        auditLogsQuerySchema.parse(req.query),
      ),
    );
  },

  async listRoles(_req: Request, res: Response) {
    ok(res, await adminService.listRoles());
  },

  async getRole(req: Request, res: Response) {
    const { roleId } = roleIdParamsSchema.parse(req.params);
    ok(res, await adminService.getRole(roleId));
  },

  async updateRole(req: Request, res: Response) {
    const { roleId } = roleIdParamsSchema.parse(req.params);
    const result = await adminService.updateRole(
      roleId,
      updateRoleSchema.parse(req.body),
    );
    ok(res, result, 'Role berhasil diperbarui');
  },

  async listPermissions(_req: Request, res: Response) {
    ok(res, await adminService.listPermissions());
  },

  async createPermission(req: Request, res: Response) {
    const result = await adminService.createPermission(
      createPermissionSchema.parse(req.body),
    );
    ok(res, result, 'Permission berhasil dibuat', 201);
  },

  async getPermission(req: Request, res: Response) {
    const { permissionId } = permissionIdParamsSchema.parse(req.params);
    ok(res, await adminService.getPermission(permissionId));
  },

  async updatePermission(req: Request, res: Response) {
    const { permissionId } = permissionIdParamsSchema.parse(req.params);
    const result = await adminService.updatePermission(
      permissionId,
      updatePermissionSchema.parse(req.body),
    );
    ok(res, result, 'Permission berhasil diperbarui');
  },

  async deletePermission(req: Request, res: Response) {
    const { permissionId } = permissionIdParamsSchema.parse(req.params);
    await adminService.deletePermission(permissionId);
    ok(res, null, 'Permission berhasil dihapus');
  },
};
