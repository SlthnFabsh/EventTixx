import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { usersService } from '../services/users.service';
import {
  createStaffSchema,
  listUsersQuerySchema,
  updateAdminUserSchema,
  userIdParamsSchema,
} from '../modules/admin/users.schemas';

export const usersController = {
  async create(req: Request, res: Response) {
    const result = await usersService.createStaff(
      createStaffSchema.parse(req.body),
    );
    ok(res, result, 'Akun staff berhasil dibuat', 201);
  },

  async list(req: Request, res: Response) {
    ok(
      res,
      await usersService.list(listUsersQuerySchema.parse(req.query)),
    );
  },

  async get(req: Request, res: Response) {
    const { userId } = userIdParamsSchema.parse(req.params);
    ok(res, await usersService.get(userId));
  },

  async update(req: Request, res: Response) {
    const { userId } = userIdParamsSchema.parse(req.params);
    const result = await usersService.update(
      req.user!.id,
      userId,
      updateAdminUserSchema.parse(req.body),
    );
    ok(res, result, 'User berhasil diperbarui');
  },

  async suspend(req: Request, res: Response) {
    const { userId } = userIdParamsSchema.parse(req.params);
    await usersService.suspend(req.user!.id, userId);
    ok(res, null, 'User dinonaktifkan');
  },
};
