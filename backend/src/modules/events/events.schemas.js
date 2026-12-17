import { EventStatus } from '@prisma/client';
import { z } from 'zod';
import { isLocalPosterPath } from '../../lib/uploads.js';
const isPosterUrl = (value) => isLocalPosterPath(value) || /^https?:\/\/[^\s]+$/i.test(value);
const eventStatusSchema = z.enum([
    EventStatus.DRAFT,
    EventStatus.PUBLISHED,
    EventStatus.ONGOING,
    EventStatus.FINISHED,
    EventStatus.CANCELLED,
]);
const eventFields = {
    title: z.string().trim().min(3).max(200),
    description: z.string().max(10_000).nullable().optional(),
    posterUrl: z
        .string()
        .trim()
        .max(500)
        .refine(isPosterUrl, { message: 'Poster harus berupa URL http(s) atau file upload lokal' })
        .nullable()
        .optional(),
    venueName: z.string().trim().min(2).max(200),
    venueAddress: z.string().trim().max(500).nullable().optional(),
    city: z.string().trim().min(2).max(100),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    gateAccountCount: z.number().int().min(0).max(1000).default(0),
};
const validateEventDates = (data, ctx) => {
    if (data.endAt && data.endAt <= data.startAt) {
        ctx.addIssue({
            code: 'custom',
            path: ['endAt'],
            message: 'Waktu selesai harus setelah waktu mulai',
        });
    }
};
export const createEventSchema = z
    .object(eventFields)
    .superRefine(validateEventDates);
export const updateEventSchema = z
    .object({
    ...eventFields,
    gateAccountCount: z.number().int().min(0).max(1000).optional(),
    status: eventStatusSchema,
})
    .partial()
    .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
        ctx.addIssue({ code: 'custom', message: 'Minimal satu field harus diubah' });
    }
    if (data.startAt && data.endAt && data.endAt <= data.startAt) {
        ctx.addIssue({
            code: 'custom',
            path: ['endAt'],
            message: 'Waktu selesai harus setelah waktu mulai',
        });
    }
});
const categoryFields = {
    name: z.string().trim().min(1).max(100),
    description: z.string().max(2_000).nullable().optional(),
    price: z.number().int().min(0),
    quota: z.number().int().min(0),
    maxPerOrder: z.number().int().min(1).max(100).default(5),
    saleStartAt: z.coerce.date().nullable().optional(),
    saleEndAt: z.coerce.date().nullable().optional(),
};
const validateSaleWindow = (data, ctx) => {
    if (data.saleStartAt &&
        data.saleEndAt &&
        data.saleEndAt <= data.saleStartAt) {
        ctx.addIssue({
            code: 'custom',
            path: ['saleEndAt'],
            message: 'Waktu akhir penjualan harus setelah waktu mulai',
        });
    }
};
export const createCategorySchema = z
    .object(categoryFields)
    .superRefine(validateSaleWindow);
export const updateCategorySchema = z
    .object({
    ...categoryFields,
    isActive: z.boolean(),
})
    .partial()
    .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
        ctx.addIssue({ code: 'custom', message: 'Minimal satu field harus diubah' });
    }
    validateSaleWindow(data, ctx);
});
export const eventQuotaChangeSchema = z
    .object({
    categoryId: z.string().uuid().optional(),
    categoryChanges: updateCategorySchema.optional(),
    newCategory: createCategorySchema.optional(),
    gateAccountCount: z.number().int().min(0).max(1000).optional(),
})
    .superRefine((data, ctx) => {
    if (data.categoryId !== undefined && !data.categoryChanges) {
        ctx.addIssue({ code: 'custom', path: ['categoryChanges'], message: 'Perubahan kategori wajib diisi' });
    }
    if (data.categoryChanges && !data.categoryId) {
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Kategori wajib dipilih' });
    }
    if (!data.categoryChanges && !data.newCategory && data.gateAccountCount === undefined) {
        ctx.addIssue({ code: 'custom', message: 'Isi perubahan kategori atau jumlah akun Gate' });
    }
    if (data.newCategory && data.categoryId) {
        ctx.addIssue({ code: 'custom', message: 'Pilih kategori baru atau perubahan kategori yang ada' });
    }
});
export const assignStaffSchema = z.object({
    userId: z.string().uuid(),
});
export const eventIdParamsSchema = z.object({
    eventId: z.string().uuid(),
});
export const eventCategoryParamsSchema = z.object({
    eventId: z.string().uuid(),
    categoryId: z.string().uuid(),
});
export const eventStaffParamsSchema = z.object({
    eventId: z.string().uuid(),
    userId: z.string().uuid(),
});
export const rejectEventSchema = z.object({
    reviewNote: z
        .string()
        .trim()
        .min(5, 'Catatan penolakan minimal 5 karakter')
        .max(1000),
});
export const adminEventsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    status: z.nativeEnum(EventStatus).optional(),
    q: z.string().trim().min(1).max(100).optional(),
});
