import { AttendeeGender } from '@prisma/client';
import { z } from 'zod';
const phoneSchema = z
    .string()
    .trim()
    .regex(/^(?:\+62|62|0)8[0-9]{7,11}$/, 'Nomor telepon Indonesia tidak valid');

const orderItemsSchema = z
    .array(z.object({
        ticketCategoryId: z.string().uuid(),
        quantity: z.number().int().min(1).max(100),
    }))
    .min(1)
    .max(10)
    .superRefine((items, ctx) => {
        const categoryIds = new Set();
        for (const [index, item] of items.entries()) {
            if (categoryIds.has(item.ticketCategoryId)) {
                ctx.addIssue({
                    code: 'custom',
                    path: [index, 'ticketCategoryId'],
                    message: 'Kategori tiket tidak boleh diduplikasi',
                });
            }
            categoryIds.add(item.ticketCategoryId);
        }
    });

const attendeeSchema = z.object({
    ticketCategoryId: z.string().uuid(),
    fullName: z.string().trim().min(2, 'Nama pengunjung minimal 2 karakter').max(100),
    dateOfBirth: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir tidak valid')
        .refine((value) => {
            const date = new Date(`${value}T00:00:00.000Z`);
            return !Number.isNaN(date.getTime()) &&
                date.toISOString().slice(0, 10) === value &&
                date <= new Date();
        }, 'Tanggal lahir tidak valid'),
    gender: z.nativeEnum(AttendeeGender),
});

const validateAttendeeQuantities = (input, context) => {
    if (!input.attendees) {
        context.addIssue({
            code: 'custom',
            path: ['attendees'],
            message: 'Data pengunjung wajib diisi',
        });
        return;
    }

    const expected = new Map(input.items.map((item) => [item.ticketCategoryId, item.quantity]));
    const actual = new Map();
    for (const [index, attendee] of input.attendees.entries()) {
        if (!expected.has(attendee.ticketCategoryId)) {
            context.addIssue({
                code: 'custom',
                path: ['attendees', index, 'ticketCategoryId'],
                message: 'Kategori pengunjung tidak ditemukan dalam order',
            });
        }
        actual.set(attendee.ticketCategoryId, (actual.get(attendee.ticketCategoryId) ?? 0) + 1);
    }
    for (const [ticketCategoryId, quantity] of expected) {
        if ((actual.get(ticketCategoryId) ?? 0) !== quantity) {
            context.addIssue({
                code: 'custom',
                path: ['attendees'],
                message: 'Jumlah data pengunjung harus sama dengan jumlah tiket per kategori',
            });
            return;
        }
    }
    if (actual.size !== expected.size) {
        context.addIssue({
            code: 'custom',
            path: ['attendees'],
            message: 'Kategori pengunjung tidak sesuai dengan item order',
        });
    }
};

const orderFields = {
    eventId: z.string().uuid(),
    items: orderItemsSchema,
    attendees: z.array(attendeeSchema).min(1).max(1000),
    protectionSelected: z.boolean().default(false),
    voucherCode: z.string().trim().min(1).max(64).optional(),
    pointsToUse: z.number().int().min(0).default(0),
};

const memberBuyerSchema = z
    .object({
        email: z.string().trim().email().toLowerCase().optional(),
        phone: phoneSchema.optional(),
    })
    .optional();

export const memberOrderSchema = z.object({
    ...orderFields,
    buyer: memberBuyerSchema,
}).superRefine(validateAttendeeQuantities);

export const quoteOrderSchema = z.object({
    eventId: z.string().cuid(),
    items: z
        .array(
            z.object({
                ticketCategoryId: z.string().cuid(),
                quantity: z.number().int().min(1).max(20),
            })
        )
        .min(1)
        .max(20),
    voucherCode: z.string().trim().min(2).max(50).optional().or(z.literal('')),
    pointsToUse: z.number().int().min(0).default(0),
});

export const guestOrderSchema = z.object({
    ...orderFields,
    buyer: z.object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().email().toLowerCase(),
        phone: phoneSchema,
    }),
}).superRefine(validateAttendeeQuantities);

export const orderCodeParamsSchema = z.object({
    orderCode: z.string().regex(/^ETX-\d{6}-[A-Z0-9_-]{6}$/),
});

export const orderAccessSchema = z
    .object({
        accessToken: z.string().min(1).optional(),
    })
    .default({});

export const orderAccessQuerySchema = z.object({
    token: z.string().min(1).optional(),
});
