import { BankAccountStatus, CommissionScope, EventStatus, OrderStatus, OrganizerStatus, Prisma, RoleName, UserStatus, } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { managedEventWhere, resolveOrganizerId } from '../modules/organizers/access.js';
import { removeLocalPoster } from '../lib/uploads.js';
import { AppError } from '../utils/app-error.js';
const DEFAULT_COMMISSION_RATE_BPS = 300;
const findManagedEvent = async (actor, eventId) => {
    const event = await prisma.event.findFirst({
        where: {
            id: eventId,
            deletedAt: null,
            ...(await managedEventWhere(actor)),
        },
    });
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
    }
    return event;
};
const slugify = (value) => value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'event';
const findAvailableSlug = async (events, base, startSuffix = 1, excludeId) => {
    for (let suffix = startSuffix; suffix < startSuffix + 100; suffix += 1) {
        const slug = suffix === 1 ? base : `${base}-${suffix}`;
        const existing = await events.findUnique({
            where: { slug },
            select: { id: true },
        });
        if (!existing || existing.id === excludeId)
            return { slug, suffix };
    }
    throw new AppError('SLUG_CONFLICT', 'Tidak dapat membuat slug unik', 409);
};
const isUniqueConflict = (error) => error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';
const createAuditLog = (tx, actorId, action, entity, entityId, metadata) => tx.auditLog.create({
    data: {
        actorId,
        action,
        entity,
        entityId,
        metadata,
    },
});
const assertDateRange = (startAt, endAt, { required = false } = {}) => {
    if (!endAt) {
        if (required) {
            throw new AppError('EVENT_END_REQUIRED', 'Waktu selesai event wajib diisi', 400);
        }
        return;
    }
    if (endAt <= startAt) {
        throw new AppError('INVALID_EVENT_DATES', 'Waktu selesai harus setelah waktu mulai', 400);
    }
};
const assertSaleWindow = (saleStartAt, saleEndAt, eventStartAt) => {
    if (saleStartAt && saleEndAt && saleEndAt <= saleStartAt) {
        throw new AppError('INVALID_SALE_WINDOW', 'Waktu akhir penjualan harus setelah waktu mulai', 400);
    }
    if (saleEndAt && eventStartAt && saleEndAt > eventStartAt) {
        throw new AppError('INVALID_SALE_WINDOW', 'Waktu akhir penjualan tidak boleh melewati waktu mulai event', 400);
    }
};
const assertTransition = (current, next) => {
    if (!next || next === current)
        return;
    const allowed = {
        [EventStatus.DRAFT]: [EventStatus.CANCELLED],
        [EventStatus.PENDING_REVIEW]: [],
        [EventStatus.REJECTED]: [EventStatus.DRAFT],
        [EventStatus.PUBLISHED]: [EventStatus.ONGOING, EventStatus.CANCELLED],
        [EventStatus.ONGOING]: [EventStatus.FINISHED, EventStatus.CANCELLED],
        [EventStatus.FINISHED]: [],
        [EventStatus.CANCELLED]: [],
    };
    if (!allowed[current].includes(next)) {
        throw new AppError('INVALID_EVENT_TRANSITION', `Transisi status ${current} ke ${next} tidak diizinkan`, 409);
    }
};
const assertNotUnderReview = (event) => {
    if (event.status === EventStatus.PENDING_REVIEW) {
        throw new AppError('EVENT_UNDER_REVIEW', 'Event sedang menunggu review admin', 409);
    }
};
const assertEventReadyForPublish = async (tx, event) => {
    assertDateRange(event.startAt, event.endAt, { required: true });
    const organizer = await tx.organizer.findUnique({
        where: { id: event.organizerId },
        select: {
            status: true,
            bankAccounts: {
                where: { isPrimary: true, status: BankAccountStatus.VERIFIED },
                select: { id: true },
            },
        },
    });
    if (!organizer) {
        throw new AppError('ORGANIZER_REQUIRED', 'Organizer event tidak ditemukan', 400);
    }
    if (organizer.status !== OrganizerStatus.VERIFIED) {
        throw new AppError('ORGANIZER_NOT_VERIFIED', 'Organizer belum terverifikasi admin', 409);
    }
    if (organizer.bankAccounts.length === 0) {
        throw new AppError('PRIMARY_BANK_REQUIRED', 'Tambahkan rekening utama yang sudah diverifikasi admin', 409);
    }
    const activation = await tx.eventActivation.findUnique({
        where: { eventId: event.id },
        select: { paidAmount: true },
    });
    if (!activation || activation.paidAmount <= 0) {
        throw new AppError('EVENT_ACTIVATION_REQUIRED', 'Lunasi biaya aktivasi event sebelum mengajukan review publikasi', 409);
    }
    const activeCategories = await tx.ticketCategory.count({
        where: { eventId: event.id, isActive: true },
    });
    if (activeCategories === 0) {
        throw new AppError('ACTIVE_CATEGORY_REQUIRED', 'Tambahkan minimal satu kategori tiket aktif sebelum submit', 400);
    }
};
const findActiveRuleRate = (tx, where, now) => tx.commissionRule.findFirst({
    where: {
        isActive: true,
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        ...where,
    },
    orderBy: { effectiveFrom: 'desc' },
    select: { rateBps: true },
});
const resolveCommissionRateBps = async (tx, event) => {
    const now = new Date();
    const scopes = [
        { scope: CommissionScope.EVENT, eventId: event.id },
        { scope: CommissionScope.ORGANIZER, organizerId: event.organizerId },
        { scope: CommissionScope.GLOBAL },
    ];
    for (const scope of scopes) {
        const rule = await findActiveRuleRate(tx, scope, now);
        if (rule)
            return rule.rateBps;
    }
    return DEFAULT_COMMISSION_RATE_BPS;
};
const assertEventIsManageableInTransaction = async (tx, actor, eventId) => {
    const event = await tx.event.findFirst({
        where: {
            id: eventId,
            deletedAt: null,
            ...(await managedEventWhere(actor, tx)),
        },
        select: { id: true },
    });
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
    }
};
const assertNoPendingActivationPayment = async (tx, eventId, kind) => {
    const pending = await tx.eventActivationPayment.findFirst({
        where: { eventId, status: 'PENDING', ...(kind ? { kind } : {}) },
        select: { id: true },
    });
    if (pending) {
        throw new AppError('ACTIVATION_PAYMENT_PENDING', 'Selesaikan atau tunggu status invoice aktivasi sebelum mengubah kuota atau akun Gate', 409, {
            paymentId: pending.id,
        });
    }
};
const lockEventForActivationChange = async (tx, eventId) => {
    const [event] = await tx.$queryRaw`
    SELECT "id" FROM "events" WHERE "id" = ${eventId} FOR UPDATE
  `;
    if (!event) {
        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
    }
};
export const eventsService = {
    async list(actor) {
        return prisma.event.findMany({
            where: {
                deletedAt: null,
                ...(await managedEventWhere(actor)),
            },
            include: {
                staff: {
                    include: {
                        user: {
                            select: { id: true, name: true, email: true, status: true },
                        },
                    },
                    orderBy: { createdAt: 'asc' },
                },
                _count: {
                    select: { categories: true, vouchers: true },
                },
                activation: { select: { paidAmount: true } },
            },
            orderBy: [{ startAt: 'asc' }, { createdAt: 'desc' }],
        });
    },
    async listOrders(actor, input) {
        const eventWhere = await managedEventWhere(actor);
        const page = input.page;
        const limit = input.limit;
        const q = input.q?.trim();
        const where = {
            event: {
                deletedAt: null,
                ...eventWhere,
            },
            ...(input.eventId ? { eventId: input.eventId } : {}),
            ...(input.status ? { status: input.status } : {}),
            ...(q ? {
                OR: [
                    { orderCode: { contains: q, mode: 'insensitive' } },
                    { buyerName: { contains: q, mode: 'insensitive' } },
                    { buyerEmail: { contains: q, mode: 'insensitive' } },
                ],
            } : {}),
        };
        const [items, total] = await Promise.all([
            prisma.order.findMany({
                where,
                include: {
                    event: { select: { id: true, title: true, startAt: true } },
                    payments: {
                        select: { status: true, paymentType: true, grossAmount: true },
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                    },
                    _count: { select: { tickets: true, attendees: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.order.count({ where }),
        ]);
        return {
            items,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        };
    },
    async listAttendees(actor, input) {
        const eventWhere = await managedEventWhere(actor);
        const page = input.page;
        const limit = input.limit;
        const q = input.q?.trim();
        const where = {
            order: {
                event: {
                    deletedAt: null,
                    ...eventWhere,
                },
                ...(input.eventId ? { eventId: input.eventId } : {}),
            },
            ...(q ? { fullName: { contains: q, mode: 'insensitive' } } : {}),
        };
        const [items, total] = await Promise.all([
            prisma.orderAttendee.findMany({
                where,
                include: {
                    order: {
                        select: {
                            orderCode: true,
                            status: true,
                            buyerEmail: true,
                            event: { select: { id: true, title: true, startAt: true } },
                        },
                    },
                    orderItem: { select: { ticketCategory: { select: { name: true } } } },
                    ticket: { select: { ticketCode: true, status: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.orderAttendee.count({ where }),
        ]);
        return {
            items,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        };
    },
    async listGateOfficers() {
        return prisma.user.findMany({
            where: {
                role: { name: RoleName.GATE_OFFICER },
                status: UserStatus.ACTIVE,
            },
            select: { id: true, name: true, email: true },
            orderBy: { name: 'asc' },
        });
    },
    async get(actor, eventId) {
        const event = await prisma.event.findFirst({
            where: {
                id: eventId,
                deletedAt: null,
                ...(await managedEventWhere(actor)),
            },
            include: {
                categories: { orderBy: { createdAt: 'asc' } },
                staff: {
                    include: {
                        user: {
                            select: { id: true, name: true, email: true, status: true },
                        },
                    },
                },
                activation: { select: { paidAmount: true } },
            },
        });
        if (!event) {
            throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
        }
        return event;
    },
    async create(actor, input) {
        assertDateRange(input.startAt, input.endAt, { required: true });
        const organizerId = await resolveOrganizerId(actor);
        const base = slugify(input.title);
        let nextSuffix = 1;
        for (let attempt = 0; attempt < 100; attempt += 1) {
            const candidate = await findAvailableSlug(prisma.event, base, nextSuffix);
            try {
                return await prisma.$transaction(async (tx) => {
                    const event = await tx.event.create({
                        data: {
                            ...input,
                            organizerId,
                            slug: candidate.slug,
                            createdById: actor.id,
                            status: EventStatus.DRAFT,
                        },
                    });
                    const commissionRateBps = await resolveCommissionRateBps(tx, event);
                    const createdEvent = await tx.event.update({
                        where: { id: event.id },
                        data: { commissionRateBps },
                    });
                    await createAuditLog(tx, actor.id, 'EVENT_CREATED', 'event', event.id, {
                        title: event.title,
                        slug: event.slug,
                        commissionRateBps,
                    });
                    return createdEvent;
                });
            }
            catch (error) {
                if (!isUniqueConflict(error))
                    throw error;
                nextSuffix = candidate.suffix + 1;
            }
        }
        throw new AppError('SLUG_CONFLICT', 'Tidak dapat membuat slug unik', 409);
    },
    async update(actor, eventId, input) {
        const current = await findManagedEvent(actor, eventId);
        assertNotUnderReview(current);
        if (input.status === EventStatus.PUBLISHED) {
            throw new AppError('EVENT_APPROVAL_REQUIRED', 'Publikasi event harus lewat review admin. Gunakan endpoint submit.', 400);
        }
        if (![EventStatus.DRAFT, EventStatus.REJECTED].includes(current.status) &&
            (input.startAt !== undefined || input.endAt !== undefined)) {
            throw new AppError('EVENT_SCHEDULE_LOCKED', 'Jadwal event hanya dapat diubah saat event masih draft atau ditolak admin', 409);
        }
        if (input.gateAccountCount !== undefined) {
            if (![EventStatus.DRAFT, EventStatus.REJECTED].includes(current.status)) {
                throw new AppError('EVENT_GATE_COUNT_LOCKED', 'Jumlah akun Gate hanya dapat diubah saat event masih draft atau ditolak', 409);
            }
            const assignedGateCount = await prisma.eventStaff.count({ where: { eventId } });
            if (input.gateAccountCount < assignedGateCount) {
                throw new AppError('GATE_ASSIGNMENTS_EXCEED_LIMIT', 'Jumlah akun Gate tidak boleh lebih kecil dari petugas yang sudah ditugaskan', 400);
            }
            const activation = await prisma.eventActivation.findUnique({ where: { eventId } });
            if (activation && input.gateAccountCount !== current.gateAccountCount) {
                throw new AppError('EVENT_GATE_CHANGE_REQUIRES_ACTIVATION_FLOW', 'Ubah jumlah akun Gate melalui alur perubahan aktivasi agar biaya tambahan dapat dihitung', 409);
            }
        }
        const nextStartAt = input.startAt ?? current.startAt;
        const nextEndAt = input.endAt === undefined ? current.endAt : input.endAt;
        assertDateRange(nextStartAt, nextEndAt);
        if (input.startAt !== undefined) {
            const conflictingCategory = await prisma.ticketCategory.findFirst({
                where: { eventId, saleEndAt: { gt: nextStartAt } },
                select: { name: true },
            });
            if (conflictingCategory) {
                throw new AppError('INVALID_SALE_WINDOW', `Waktu mulai event tidak boleh lebih awal dari waktu tutup penjualan kategori ${conflictingCategory.name}`, 400);
            }
        }
        assertTransition(current.status, input.status);
        if (input.status === EventStatus.CANCELLED) {
            const paidOrders = await prisma.order.count({
                where: { eventId, status: OrderStatus.PAID },
            });
            if (paidOrders > 0) {
                throw new AppError('EVENT_HAS_PAID_ORDERS', 'Refund semua order lunas sebelum membatalkan event', 409);
            }
        }
        const titleChanged = input.title !== undefined && input.title !== current.title;
        const base = titleChanged && input.title ? slugify(input.title) : undefined;
        let nextSuffix = 1;
        for (let attempt = 0; attempt < 100; attempt += 1) {
            const candidate = base
                ? await findAvailableSlug(prisma.event, base, nextSuffix, eventId)
                : { slug: current.slug, suffix: 1 };
            try {
                const updatedEvent = await prisma.$transaction(async (tx) => {
                    await assertEventIsManageableInTransaction(tx, actor, eventId);
                    if (input.gateAccountCount !== undefined) {
                        await lockEventForActivationChange(tx, eventId);
                        await assertNoPendingActivationPayment(tx, eventId);
                        const activation = await tx.eventActivation.findUnique({ where: { eventId } });
                        if (activation && input.gateAccountCount !== current.gateAccountCount) {
                            throw new AppError('EVENT_GATE_CHANGE_REQUIRES_ACTIVATION_FLOW', 'Ubah jumlah akun Gate melalui alur perubahan aktivasi agar biaya tambahan dapat dihitung', 409);
                        }
                    }
                    const data = {
                        ...(input.title !== undefined ? { title: input.title } : {}),
                        ...(input.description !== undefined
                            ? { description: input.description }
                            : {}),
                        ...(input.posterUrl !== undefined
                            ? { posterUrl: input.posterUrl }
                            : {}),
                        ...(input.venueName !== undefined
                            ? { venueName: input.venueName }
                            : {}),
                        ...(input.venueAddress !== undefined
                            ? { venueAddress: input.venueAddress }
                            : {}),
                        ...(input.city !== undefined ? { city: input.city } : {}),
                        ...(input.startAt !== undefined ? { startAt: input.startAt } : {}),
                        ...(input.endAt !== undefined ? { endAt: input.endAt } : {}),
                        ...(input.gateAccountCount !== undefined ? { gateAccountCount: input.gateAccountCount } : {}),
                        ...(input.status !== undefined ? { status: input.status } : {}),
                        ...(titleChanged ? { slug: candidate.slug } : {}),
                    };
                    const result = await tx.event.updateMany({
                        where: {
                            id: eventId,
                            deletedAt: null,
                            status: current.status,
                            ...(await managedEventWhere(actor, tx)),
                        },
                        data,
                    });
                    if (result.count !== 1) {
                        throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
                    }
                    const event = await tx.event.findUnique({ where: { id: eventId } });
                    if (!event) {
                        throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
                    }
                    await createAuditLog(tx, actor.id, 'EVENT_UPDATED', 'event', event.id, { fields: Object.keys(input) });
                    return event;
                });
                if (input.posterUrl !== undefined && current.posterUrl && current.posterUrl !== updatedEvent.posterUrl) {
                    await removeLocalPoster(current.posterUrl);
                }
                return updatedEvent;
            }
            catch (error) {
                if (!base || !isUniqueConflict(error))
                    throw error;
                nextSuffix = candidate.suffix + 1;
            }
        }
        throw new AppError('SLUG_CONFLICT', 'Tidak dapat membuat slug unik', 409);
    },
    async remove(actor, eventId) {
        const current = await findManagedEvent(actor, eventId);
        await prisma.$transaction(async (tx) => {
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            const paidOrders = await tx.order.count({
                where: { eventId, status: OrderStatus.PAID },
            });
            if (paidOrders > 0) {
                throw new AppError('EVENT_HAS_PAID_ORDERS', 'Event dengan order PAID tidak dapat dihapus', 409);
            }
            const result = await tx.event.updateMany({
                where: {
                    id: eventId,
                    deletedAt: null,
                    status: current.status,
                    ...(await managedEventWhere(actor, tx)),
                },
                data: { deletedAt: new Date() },
            });
            if (result.count !== 1) {
                throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await createAuditLog(tx, actor.id, 'EVENT_DELETED', 'event', eventId, { title: current.title });
        });
    },
    async submit(actor, eventId) {
        const current = await findManagedEvent(actor, eventId);
        if (current.status !== EventStatus.DRAFT && current.status !== EventStatus.REJECTED) {
            throw new AppError('INVALID_EVENT_TRANSITION', 'Hanya event DRAFT atau REJECTED yang dapat diajukan', 409);
        }
        return prisma.$transaction(async (tx) => {
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            await assertEventReadyForPublish(tx, current);
            const result = await tx.event.updateMany({
                where: {
                    id: eventId,
                    deletedAt: null,
                    status: current.status,
                    ...(await managedEventWhere(actor, tx)),
                },
                data: {
                    status: EventStatus.PENDING_REVIEW,
                    submittedAt: new Date(),
                    reviewedAt: null,
                    reviewedById: null,
                    reviewNote: null,
                },
            });
            if (result.count !== 1) {
                throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await createAuditLog(tx, actor.id, 'EVENT_SUBMITTED', 'event', eventId, {
                previousStatus: current.status,
            });
            return tx.event.findUnique({ where: { id: eventId } });
        });
    },
    async approve(actor, eventId) {
        return prisma.$transaction(async (tx) => {
            const event = await tx.event.findFirst({
                where: { id: eventId, deletedAt: null },
                select: {
                    id: true,
                    status: true,
                    organizerId: true,
                    startAt: true,
                    endAt: true,
                },
            });
            if (!event) {
                throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
            }
            if (event.status !== EventStatus.PENDING_REVIEW) {
                throw new AppError('EVENT_NOT_PENDING_REVIEW', 'Event tidak sedang menunggu review', 409);
            }
            await assertEventReadyForPublish(tx, event);
            const commissionRateBps = await resolveCommissionRateBps(tx, event);
            const result = await tx.event.updateMany({
                where: { id: eventId, status: EventStatus.PENDING_REVIEW, deletedAt: null },
                data: {
                    status: EventStatus.PUBLISHED,
                    reviewedAt: new Date(),
                    reviewedById: actor.id,
                    reviewNote: null,
                    commissionRateBps,
                },
            });
            if (result.count !== 1) {
                throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await createAuditLog(tx, actor.id, 'EVENT_APPROVED', 'event', eventId, {
                commissionRateBps,
            });
            return tx.event.findUnique({ where: { id: eventId } });
        });
    },
    async reject(actor, eventId, reviewNote) {
        return prisma.$transaction(async (tx) => {
            const event = await tx.event.findFirst({
                where: { id: eventId, deletedAt: null },
                select: { id: true, status: true },
            });
            if (!event) {
                throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
            }
            if (event.status !== EventStatus.PENDING_REVIEW) {
                throw new AppError('EVENT_NOT_PENDING_REVIEW', 'Event tidak sedang menunggu review', 409);
            }
            const result = await tx.event.updateMany({
                where: { id: eventId, status: EventStatus.PENDING_REVIEW, deletedAt: null },
                data: {
                    status: EventStatus.REJECTED,
                    reviewedAt: new Date(),
                    reviewedById: actor.id,
                    reviewNote,
                },
            });
            if (result.count !== 1) {
                throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await createAuditLog(tx, actor.id, 'EVENT_REJECTED', 'event', eventId, {
                reviewNote,
            });
            return tx.event.findUnique({ where: { id: eventId } });
        });
    },
    async deactivate(actor, eventId) {
        return prisma.$transaction(async (tx) => {
            const event = await tx.event.findFirst({
                where: { id: eventId, deletedAt: null },
                select: { id: true, title: true, status: true },
            });
            if (!event) {
                throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
            }
            if (event.status === EventStatus.CANCELLED) {
                throw new AppError('EVENT_ALREADY_CANCELLED', 'Event sudah dinonaktifkan', 409);
            }
            if (![EventStatus.PUBLISHED, EventStatus.ONGOING].includes(event.status)) {
                throw new AppError('INVALID_EVENT_TRANSITION', 'Hanya event yang terbit atau berlangsung yang dapat dinonaktifkan', 409);
            }
            const paidOrders = await tx.order.count({
                where: { eventId, status: OrderStatus.PAID },
            });
            if (paidOrders > 0) {
                throw new AppError('EVENT_HAS_PAID_ORDERS', 'Event masih memiliki order lunas. Selesaikan refund sebelum menonaktifkan event.', 409);
            }
            const result = await tx.event.updateMany({
                where: {
                    id: eventId,
                    deletedAt: null,
                    status: event.status,
                },
                data: {
                    status: EventStatus.CANCELLED,
                    reviewedAt: new Date(),
                    reviewedById: actor.id,
                },
            });
            if (result.count !== 1) {
                throw new AppError('EVENT_CHANGED', 'Event berubah bersamaan. Muat ulang lalu coba lagi.', 409);
            }
            await createAuditLog(tx, actor.id, 'EVENT_DEACTIVATED', 'event', eventId, {
                title: event.title,
                previousStatus: event.status,
            });
            return tx.event.findUnique({ where: { id: eventId } });
        });
    },
    async adminList(input) {
        const where = {
            deletedAt: null,
            ...(input.status ? { status: input.status } : {}),
            ...(input.q
                ? {
                    OR: [
                        { title: { contains: input.q, mode: 'insensitive' } },
                        { slug: { contains: input.q, mode: 'insensitive' } },
                        { organizer: { name: { contains: input.q, mode: 'insensitive' } } },
                    ],
                }
                : {}),
        };
        const [items, total] = await Promise.all([
            prisma.event.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: [
                    { submittedAt: { sort: 'desc', nulls: 'last' } },
                    { createdAt: 'desc' },
                ],
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    status: true,
                    city: true,
                    venueName: true,
                    startAt: true,
                    endAt: true,
                    submittedAt: true,
                    reviewedAt: true,
                    reviewNote: true,
                    commissionRateBps: true,
                    createdAt: true,
                    organizer: { select: { id: true, name: true, slug: true } },
                    reviewedBy: { select: { id: true, name: true } },
                    _count: { select: { categories: true, orders: true } },
                },
            }),
            prisma.event.count({ where }),
        ]);
        const itemsWithRate = await Promise.all(items.map(async (event) => {
            if (
                event.commissionRateBps !== 0 ||
                ![EventStatus.DRAFT, EventStatus.PENDING_REVIEW, EventStatus.REJECTED].includes(event.status)
            ) {
                return event;
            }
            return {
                ...event,
                commissionRateBps: await resolveCommissionRateBps(prisma, {
                    id: event.id,
                    organizerId: event.organizer.id,
                }),
            };
        }));
        return {
            items: itemsWithRate,
            pagination: {
                page: input.page,
                limit: input.limit,
                total,
                totalPages: Math.ceil(total / input.limit),
            },
        };
    },
    async listCategories(actor, eventId) {
        await findManagedEvent(actor, eventId);
        return prisma.ticketCategory.findMany({
            where: { eventId },
            orderBy: { createdAt: 'asc' },
        });
    },
    async createCategory(actor, eventId, input) {
        const event = await findManagedEvent(actor, eventId);
        assertNotUnderReview(event);
        assertSaleWindow(input.saleStartAt ?? null, input.saleEndAt ?? null, event.startAt);
        return prisma.$transaction(async (tx) => {
            await lockEventForActivationChange(tx, eventId);
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            await assertNoPendingActivationPayment(tx, eventId, 'QUOTA_CHANGE');
            if (await tx.eventActivation.findUnique({ where: { eventId } })) {
                throw new AppError('ACTIVATION_QUOTA_CHANGE_REQUIRED', 'Tambahkan kategori melalui alur perubahan kuota aktivasi event', 409);
            }
            const category = await tx.ticketCategory.create({
                data: { ...input, eventId },
            });
            await createAuditLog(tx, actor.id, 'TICKET_CATEGORY_CREATED', 'ticket_category', category.id, { eventId, name: category.name });
            return category;
        });
    },
    async updateCategory(actor, eventId, categoryId, input) {
        const event = await findManagedEvent(actor, eventId);
        assertNotUnderReview(event);
        if (![EventStatus.DRAFT, EventStatus.REJECTED].includes(event.status) &&
            (input.saleStartAt !== undefined || input.saleEndAt !== undefined)) {
            throw new AppError('CATEGORY_SALE_WINDOW_LOCKED', 'Jadwal penjualan kategori hanya dapat diubah saat event masih draft atau ditolak admin', 409);
        }
        return prisma.$transaction(async (tx) => {
            await lockEventForActivationChange(tx, eventId);
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            const current = await tx.ticketCategory.findFirst({
                where: { id: categoryId, eventId },
            });
            if (!current) {
                throw new AppError('TICKET_CATEGORY_NOT_FOUND', 'Kategori tiket tidak ditemukan', 404);
            }
            await assertNoPendingActivationPayment(tx, eventId, 'QUOTA_CHANGE');
            const activation = await tx.eventActivation.findUnique({ where: { eventId } });
            if (activation &&
                ((input.quota !== undefined && input.quota > current.quota) ||
                    (input.isActive === true && !current.isActive))) {
                throw new AppError('ACTIVATION_QUOTA_CHANGE_REQUIRED', 'Gunakan alur perubahan kategori untuk event yang sudah diaktivasi', 409);
            }
            const quota = input.quota ?? current.quota;
            if (quota < current.sold + current.reserved) {
                throw new AppError('QUOTA_BELOW_ALLOCATED', 'Kuota tidak boleh lebih kecil dari tiket terjual dan ter-reserve', 400);
            }
            const saleStartAt = input.saleStartAt === undefined
                ? current.saleStartAt
                : input.saleStartAt;
            const saleEndAt = input.saleEndAt === undefined ? current.saleEndAt : input.saleEndAt;
            assertSaleWindow(saleStartAt, saleEndAt, event.startAt);
            const category = await tx.ticketCategory.update({
                where: { id: categoryId },
                data: input,
            });
            if (input.quota !== undefined && input.quota !== current.quota ||
                input.isActive !== undefined && input.isActive !== current.isActive) {
                await tx.eventQuotaChange.create({
                    data: {
                        eventId,
                        requestedById: actor.id,
                        status: 'APPLIED',
                        beforeSnapshot: { categoryId, quota: current.quota, isActive: current.isActive },
                        afterSnapshot: { categoryId, quota: category.quota, isActive: category.isActive },
                        appliedAt: new Date(),
                    },
                });
            }
            await createAuditLog(tx, actor.id, 'TICKET_CATEGORY_UPDATED', 'ticket_category', category.id, { eventId, fields: Object.keys(input) });
            return category;
        });
    },
    async deactivateCategory(actor, eventId, categoryId) {
        assertNotUnderReview(await findManagedEvent(actor, eventId));
        await prisma.$transaction(async (tx) => {
            await lockEventForActivationChange(tx, eventId);
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            const current = await tx.ticketCategory.findFirst({
                where: { id: categoryId, eventId },
            });
            if (!current) {
                throw new AppError('TICKET_CATEGORY_NOT_FOUND', 'Kategori tiket tidak ditemukan', 404);
            }
            await assertNoPendingActivationPayment(tx, eventId, 'QUOTA_CHANGE');
            if (current.isActive) {
                const activation = await tx.eventActivation.findUnique({ where: { eventId } });
                if (activation) {
                    throw new AppError('ACTIVATION_QUOTA_CHANGE_REQUIRED', 'Ubah kategori melalui alur perubahan event yang sudah diaktivasi', 409);
                }
                await tx.ticketCategory.update({
                    where: { id: categoryId },
                    data: { isActive: false },
                });
                await tx.eventQuotaChange.create({
                    data: {
                        eventId,
                        requestedById: actor.id,
                        status: 'APPLIED',
                        beforeSnapshot: { categoryId, quota: current.quota, isActive: current.isActive },
                        afterSnapshot: { categoryId, quota: current.quota, isActive: false },
                        appliedAt: new Date(),
                    },
                });
                await createAuditLog(tx, actor.id, 'TICKET_CATEGORY_DEACTIVATED', 'ticket_category', categoryId, { eventId, name: current.name });
            }
        });
    },
    async assignGateOfficer(actor, eventId, userId) {
        return prisma.$transaction(async (tx) => {
            await lockEventForActivationChange(tx, eventId);
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            const user = await tx.user.findUnique({
                where: { id: userId },
                select: { id: true, role: { select: { name: true } } },
            });
            if (!user) {
                throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
            }
            if (user.role.name !== RoleName.GATE_OFFICER) {
                throw new AppError('INVALID_STAFF_ROLE', 'User yang ditugaskan harus memiliki role GATE_OFFICER', 400);
            }
            const event = await tx.event.findUnique({
                where: { id: eventId },
                select: { gateAccountCount: true },
            });
            await assertNoPendingActivationPayment(tx, eventId);
            const assignedCount = await tx.eventStaff.count({ where: { eventId } });
            const alreadyAssigned = await tx.eventStaff.findUnique({
                where: { eventId_userId: { eventId, userId } },
            });
            if (!alreadyAssigned && assignedCount >= (event?.gateAccountCount ?? 0)) {
                throw new AppError('GATE_CAPACITY_REQUIRES_ACTIVATION', 'Tingkatkan jumlah akun Gate melalui pengaturan aktivasi event sebelum menugaskan petugas tambahan', 409);
            }
            return tx.eventStaff.upsert({
                where: { eventId_userId: { eventId, userId } },
                update: {},
                create: { eventId, userId },
            });
        });
    },
    async unassignGateOfficer(actor, eventId, userId) {
        await prisma.$transaction(async (tx) => {
            await assertEventIsManageableInTransaction(tx, actor, eventId);
            const result = await tx.eventStaff.deleteMany({
                where: { eventId, userId },
            });
            if (result.count === 0) {
                throw new AppError('EVENT_STAFF_NOT_FOUND', 'Penugasan gate officer tidak ditemukan', 404);
            }
        });
    },
};

const transitionScheduledEvents = async (fromStatus, toStatus, where, action, now) => prisma.$transaction(async (tx) => {
    const events = await tx.event.findMany({
        where: {
            status: fromStatus,
            deletedAt: null,
            ...where,
        },
        select: { id: true, title: true },
    });
    if (events.length === 0)
        return 0;
    const ids = events.map((event) => event.id);
    const result = await tx.event.updateMany({
        where: {
            id: { in: ids },
            status: fromStatus,
            deletedAt: null,
            ...where,
        },
        data: { status: toStatus },
    });
    if (result.count > 0) {
        await tx.auditLog.createMany({
            data: events.map((event) => ({
                actorId: null,
                action,
                entity: 'event',
                entityId: event.id,
                metadata: {
                    title: event.title,
                    from: fromStatus,
                    to: toStatus,
                    scheduledAt: now.toISOString(),
                },
            })),
        });
    }
    return result.count;
});

export const syncScheduledEventStatuses = async (now = new Date()) => {
    const started = await transitionScheduledEvents(EventStatus.PUBLISHED, EventStatus.ONGOING, {
        startAt: { lte: now },
    }, 'EVENT_AUTO_STARTED', now);
    const finished = await transitionScheduledEvents(EventStatus.ONGOING, EventStatus.FINISHED, {
        endAt: { not: null, lte: now },
    }, 'EVENT_AUTO_FINISHED', now);
    return { started, finished };
};
