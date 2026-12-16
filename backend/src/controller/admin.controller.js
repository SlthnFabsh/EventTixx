import { ok } from '../utils/response.js';
import { adminService } from '../services/admin.service.js';
import { commissionRulesService } from '../services/commission-rules.service.js';
import { adminOrderParamsSchema, adminOrdersQuerySchema, adminPaymentsQuerySchema, adminReportsQuerySchema, auditLogsQuerySchema, commissionRuleParamsSchema, createCommissionRuleSchema, createPermissionSchema, emailLogParamsSchema, emailLogsQuerySchema, permissionIdParamsSchema, roleIdParamsSchema, updateCommissionRuleSchema, updatePermissionSchema, updateRoleSchema, } from '../modules/admin/admin.schemas.js';
export const adminController = {
    async listOrders(req, res) {
        const result = await adminService.listOrders(adminOrdersQuerySchema.parse(req.query));
        ok(res, result);
    },
    async getOrder(req, res) {
        const { id } = adminOrderParamsSchema.parse(req.params);
        ok(res, await adminService.getOrder(id));
    },
    async listPayments(req, res) {
        const result = await adminService.listPayments(adminPaymentsQuerySchema.parse(req.query));
        ok(res, result);
    },
    async reports(req, res) {
        const result = await adminService.reports(adminReportsQuerySchema.parse(req.query));
        ok(res, result);
    },
    async systemInfo(_req, res) {
        ok(res, await adminService.systemInfo());
    },
    async listCommissionRules(_req, res) {
        ok(res, await commissionRulesService.list());
    },
    async createCommissionRule(req, res) {
        const input = createCommissionRuleSchema.parse(req.body);
        ok(res, await commissionRulesService.create(req.user.id, input), 'Aturan komisi berhasil dibuat', 201);
    },
    async updateCommissionRule(req, res) {
        const { ruleId } = commissionRuleParamsSchema.parse(req.params);
        const input = updateCommissionRuleSchema.parse(req.body);
        ok(res, await commissionRulesService.update(req.user.id, ruleId, input), 'Aturan komisi berhasil diperbarui');
    },
    async dashboard(_req, res) {
        ok(res, await adminService.dashboard());
    },
    async listEmailLogs(req, res) {
        const result = await adminService.listEmailLogs(emailLogsQuerySchema.parse(req.query));
        ok(res, result);
    },
    async resendEmailLog(req, res) {
        const { emailLogId } = emailLogParamsSchema.parse(req.params);
        const result = await adminService.resendEmailLog(emailLogId);
        ok(res, result, result.sent
            ? 'Email berhasil dikirim ulang'
            : 'Email belum berhasil dikirim ulang', result.sent ? 200 : 202);
    },
    async listAuditLogs(req, res) {
        ok(res, await adminService.listAuditLogs(auditLogsQuerySchema.parse(req.query)));
    },
    async listRoles(_req, res) {
        ok(res, await adminService.listRoles());
    },
    async getRole(req, res) {
        const { roleId } = roleIdParamsSchema.parse(req.params);
        ok(res, await adminService.getRole(roleId));
    },
    async updateRole(req, res) {
        const { roleId } = roleIdParamsSchema.parse(req.params);
        const result = await adminService.updateRole(roleId, updateRoleSchema.parse(req.body));
        ok(res, result, 'Role berhasil diperbarui');
    },
    async listPermissions(_req, res) {
        ok(res, await adminService.listPermissions());
    },
    async createPermission(req, res) {
        const result = await adminService.createPermission(createPermissionSchema.parse(req.body));
        ok(res, result, 'Permission berhasil dibuat', 201);
    },
    async getPermission(req, res) {
        const { permissionId } = permissionIdParamsSchema.parse(req.params);
        ok(res, await adminService.getPermission(permissionId));
    },
    async updatePermission(req, res) {
        const { permissionId } = permissionIdParamsSchema.parse(req.params);
        const result = await adminService.updatePermission(permissionId, updatePermissionSchema.parse(req.body));
        ok(res, result, 'Permission berhasil diperbarui');
    },
    async deletePermission(req, res) {
        const { permissionId } = permissionIdParamsSchema.parse(req.params);
        await adminService.deletePermission(permissionId);
        ok(res, null, 'Permission berhasil dihapus');
    },
};
