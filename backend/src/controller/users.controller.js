import { ok } from '../utils/response.js';
import { usersService } from '../services/users.service.js';
import { createStaffSchema, listUsersQuerySchema, updateAdminUserSchema, userIdParamsSchema, } from '../modules/admin/users.schemas.js';
export const usersController = {
    async create(req, res) {
        const result = await usersService.createStaff(createStaffSchema.parse(req.body));
        ok(res, result, 'Akun staff berhasil dibuat', 201);
    },
    async list(req, res) {
        ok(res, await usersService.list(listUsersQuerySchema.parse(req.query)));
    },
    async get(req, res) {
        const { userId } = userIdParamsSchema.parse(req.params);
        ok(res, await usersService.get(userId));
    },
    async update(req, res) {
        const { userId } = userIdParamsSchema.parse(req.params);
        const result = await usersService.update(req.user.id, userId, updateAdminUserSchema.parse(req.body));
        ok(res, result, 'User berhasil diperbarui');
    },
    async delete(req, res) {
        const { userId } = userIdParamsSchema.parse(req.params);
        await usersService.delete(req.user.id, userId);
        ok(res, null, 'User berhasil dihapus');
    },
};
