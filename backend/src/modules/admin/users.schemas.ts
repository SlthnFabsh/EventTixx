import { RoleName, UserStatus } from '@prisma/client';
import { z } from 'zod';

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
  email: z.string().trim().email('Format email tidak valid').toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+]{8,20}$/, 'Nomor telepon tidak valid')
    .optional(),
  password: z.string().min(8, 'Password minimal 8 karakter').max(100),
  role: z.enum([RoleName.EVENT_MANAGER, RoleName.GATE_OFFICER], {
    message: 'Role staff harus EVENT_MANAGER atau GATE_OFFICER',
  }),
});

export const listUsersQuerySchema = z.object({
  role: z
    .enum([
      RoleName.SUPER_ADMIN,
      RoleName.EVENT_MANAGER,
      RoleName.GATE_OFFICER,
      RoleName.CUSTOMER,
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const userIdParamsSchema = z.object({
  userId: z.string().uuid(),
});

export const updateAdminUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+]{8,20}$/)
      .nullable()
      .optional(),
    password: z.string().min(8).max(100).optional(),
    role: z.nativeEnum(RoleName).optional(),
    status: z.nativeEnum(UserStatus).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field harus diubah',
  });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>;
