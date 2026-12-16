import { CommissionScope, EmailStatus, OrderStatus, PaymentStatus, } from '@prisma/client';
import { z } from 'zod';
const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
};
const dateRange = {
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
};
export const adminOrdersQuerySchema = z
    .object({
    ...pagination,
    ...dateRange,
    status: z.nativeEnum(OrderStatus).optional(),
    eventId: z.string().uuid().optional(),
    paymentType: z.string().trim().min(1).max(64).optional(),
    q: z.string().trim().min(1).max(100).optional(),
})
    .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir',
    path: ['to'],
});
export const adminOrderParamsSchema = z.object({
    id: z.string().uuid(),
});
export const adminPaymentsQuerySchema = z
    .object({
    ...pagination,
    ...dateRange,
    status: z.nativeEnum(PaymentStatus).optional(),
    q: z.string().trim().min(1).max(100).optional(),
})
    .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir',
    path: ['to'],
});
export const adminReportsQuerySchema = z
    .object({
    ...dateRange,
    eventId: z.string().uuid().optional(),
})
    .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir',
    path: ['to'],
});
export const commissionRuleParamsSchema = z.object({
    ruleId: z.string().uuid(),
});
export const createCommissionRuleSchema = z
    .object({
    name: z.string().trim().min(2).max(100),
    scope: z.nativeEnum(CommissionScope),
    rateBps: z.number().int().min(0).max(10_000),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
    organizerId: z.string().uuid().nullable().optional(),
    eventId: z.string().uuid().nullable().optional(),
})
    .superRefine((value, ctx) => {
    if (value.scope === CommissionScope.ORGANIZER && !value.organizerId) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['organizerId'],
            message: 'Organizer wajib dipilih untuk aturan scope organizer',
        });
    }
    if (value.scope === CommissionScope.EVENT && !value.eventId) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['eventId'],
            message: 'Event wajib dipilih untuk aturan scope event',
        });
    }
    if (value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['effectiveTo'],
            message: 'Waktu akhir harus setelah waktu mulai berlaku',
        });
    }
});
export const updateCommissionRuleSchema = z
    .object({
    name: z.string().trim().min(2).max(100).optional(),
    rateBps: z.number().int().min(0).max(10_000).optional(),
    effectiveFrom: z.coerce.date().optional(),
    effectiveTo: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
})
    .refine((value) => Object.keys(value).length > 0, 'Minimal satu field harus diubah');
export const emailLogParamsSchema = z.object({
    emailLogId: z.string().uuid(),
});
export const emailLogsQuerySchema = z.object({
    ...pagination,
    status: z.nativeEnum(EmailStatus).optional(),
    type: z.string().trim().min(1).max(64).optional(),
    q: z.string().trim().min(1).max(100).optional(),
});
export const auditLogsQuerySchema = z
    .object({
    ...pagination,
    action: z.string().trim().min(1).max(100).optional(),
    entity: z.string().trim().min(1).max(100).optional(),
    actorId: z.string().uuid().optional(),
    ...dateRange,
})
    .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir',
    path: ['to'],
});
export const roleIdParamsSchema = z.object({
    roleId: z.coerce.number().int().positive(),
});
export const updateRoleSchema = z
    .object({
    description: z.string().trim().max(500).nullable().optional(),
    permissionCodes: z.array(z.string().min(1).max(64)).max(100).optional(),
})
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field harus diubah',
})
    .refine((value) => !value.permissionCodes ||
    new Set(value.permissionCodes).size === value.permissionCodes.length, {
    message: 'Permission tidak boleh duplikat',
    path: ['permissionCodes'],
});
export const permissionIdParamsSchema = z.object({
    permissionId: z.coerce.number().int().positive(),
});
export const createPermissionSchema = z.object({
    code: z.string().trim().regex(/^[a-z][a-z0-9._-]{1,63}$/),
    description: z.string().trim().max(500).nullable().optional(),
});
export const updatePermissionSchema = createPermissionSchema
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field harus diubah',
});
