import { BankAccountStatus, OrganizerMemberRole, OrganizerStatus, } from '@prisma/client';
import { z } from 'zod';
const pagination = {
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
};
const phone = z
    .string()
    .trim()
    .regex(/^[0-9+]{8,20}$/, 'Nomor telepon tidak valid');
export const organizerIdParamsSchema = z.object({
    organizerId: z.string().uuid(),
});
export const bankAccountParamsSchema = z.object({
    bankAccountId: z.string().uuid(),
});
export const organizerBankAccountParamsSchema = z.object({
    organizerId: z.string().uuid(),
    bankAccountId: z.string().uuid(),
});
export const organizerMemberParamsSchema = z.object({
    userId: z.string().uuid(),
});
export const updateOrganizerSchema = z
    .object({
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    logoUrl: z.string().trim().url('URL logo tidak valid').max(500).nullable().optional(),
    contactEmail: z.string().trim().email('Format email tidak valid').toLowerCase().optional(),
    contactPhone: phone.nullable().optional(),
})
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field harus diubah',
});
const bankAccountFields = {
    bankCode: z
        .string()
        .trim()
        .min(2)
        .max(20)
        .transform((value) => value.toUpperCase()),
    bankName: z.string().trim().min(2).max(100),
    accountNumber: z
        .string()
        .trim()
        .regex(/^[0-9]{6,32}$/, 'Nomor rekening tidak valid'),
    accountHolderName: z.string().trim().min(2).max(150),
};
export const createBankAccountSchema = z.object({
    ...bankAccountFields,
    isPrimary: z.boolean().default(false),
});
export const updateBankAccountSchema = z
    .object({
    bankCode: bankAccountFields.bankCode.optional(),
    bankName: bankAccountFields.bankName.optional(),
    accountNumber: bankAccountFields.accountNumber.optional(),
    accountHolderName: bankAccountFields.accountHolderName.optional(),
    isPrimary: z.boolean().optional(),
})
    .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field harus diubah',
});
export const reviewBankAccountSchema = z.object({
    status: z.enum([BankAccountStatus.VERIFIED, BankAccountStatus.REJECTED]),
});
export const addMemberSchema = z.object({
    email: z.string().trim().email('Format email tidak valid').toLowerCase(),
    memberRole: z.nativeEnum(OrganizerMemberRole).default(OrganizerMemberRole.MANAGER),
});
export const updateMemberRoleSchema = z.object({
    memberRole: z.nativeEnum(OrganizerMemberRole),
});
export const adminOrganizersQuerySchema = z.object({
    ...pagination,
    status: z.nativeEnum(OrganizerStatus).optional(),
    q: z.string().trim().min(1).max(100).optional(),
});
export const applyOrganizerSchema = z.object({
    name: z.string().trim().min(2, 'Nama perusahaan atau organisasi minimal 2 karakter').max(150),
    phone: phone.optional(),
    acceptedTerms: z.literal(true, {
        message: 'Anda harus menyetujui Syarat & Ketentuan dan Kebijakan Privasi',
    }),
});
export const reviewOrganizerSchema = z.object({
    status: z.enum([
        OrganizerStatus.PENDING,
        OrganizerStatus.VERIFIED,
        OrganizerStatus.SUSPENDED,
    ]),
    reason: z.string().trim().max(500, 'Alasan maksimal 500 karakter').optional(),
});
