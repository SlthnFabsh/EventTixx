import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventStatus, OrganizerStatus, RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { eventsService, syncScheduledEventStatuses } from '../src/services/events.service.js';
import { AppError } from '../src/utils/app-error.js';

const manager = {
    id: 'manager-id',
    roleId: 2,
    role: RoleName.EVENT_ORGANIZER,
    email: 'manager@example.com',
    name: 'Manager',
    phone: null,
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};
const eventId = '00000000-0000-4000-8000-000000000001';
const organizerId = '00000000-0000-4000-8000-000000000010';

const replaceMethod = (target, name, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, {
        configurable: true,
        enumerable: descriptor?.enumerable ?? true,
        writable: true,
        value,
    });
    return () => {
        if (descriptor)
            Object.defineProperty(target, name, descriptor);
        else
            Reflect.deleteProperty(target, name);
    };
};

test('scheduled sync starts published events and finishes ongoing events', async () => {
    const now = new Date('2027-01-01T12:00:00.000Z');
    const calls = [];
    const transactionResults = [
        {
            event: {
                findMany: async (args) => {
                    calls.push({ step: 'start', where: args.where });
                    return [{ id: 'event-start', title: 'Event Mulai' }];
                },
                updateMany: async (args) => {
                    calls.push({ step: 'start-update', where: args.where, data: args.data });
                    return { count: 1 };
                },
            },
            auditLog: {
                createMany: async (args) => {
                    calls.push({ step: 'start-audit', data: args.data });
                    return { count: 1 };
                },
            },
        },
        {
            event: {
                findMany: async (args) => {
                    calls.push({ step: 'finish', where: args.where });
                    return [{ id: 'event-finish', title: 'Event Selesai' }];
                },
                updateMany: async (args) => {
                    calls.push({ step: 'finish-update', where: args.where, data: args.data });
                    return { count: 1 };
                },
            },
            auditLog: {
                createMany: async (args) => {
                    calls.push({ step: 'finish-audit', data: args.data });
                    return { count: 1 };
                },
            },
        },
    ];
    let index = 0;
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => {
        const tx = transactionResults[index];
        index += 1;
        return args[0](tx);
    });
    try {
        const result = await syncScheduledEventStatuses(now);
        assert.deepEqual(result, { started: 1, finished: 1 });
        assert.deepEqual(calls[0].where, {
            status: EventStatus.PUBLISHED,
            deletedAt: null,
            startAt: { lte: now },
        });
        assert.equal(calls[1].data.status, EventStatus.ONGOING);
        assert.equal(calls[2].data[0].action, 'EVENT_AUTO_STARTED');
        assert.equal(calls[2].data[0].actorId, null);
        assert.deepEqual(calls[3].where, {
            status: EventStatus.ONGOING,
            deletedAt: null,
            endAt: { not: null, lte: now },
        });
        assert.equal(calls[4].data.status, EventStatus.FINISHED);
        assert.equal(calls[5].data[0].action, 'EVENT_AUTO_FINISHED');
    }
    finally {
        restoreTransaction();
    }
});

test('scheduled sync skips events that have no matching status', async () => {
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0]({
        event: { findMany: async () => [] },
        auditLog: { createMany: async () => { throw new Error('Audit should not be written'); } },
    }));
    try {
        const result = await syncScheduledEventStatuses(new Date('2027-01-01T12:00:00.000Z'));
        assert.deepEqual(result, { started: 0, finished: 0 });
    }
    finally {
        restoreTransaction();
    }
});

test('submit rejects events without an end date', async () => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        status: EventStatus.DRAFT,
        startAt: new Date('2027-01-01T10:00:00.000Z'),
        endAt: null,
    }));
    const fakeTransaction = {
        organizerMember: { findMany: async () => [{ organizerId }] },
        event: {
            findFirst: async () => ({ id: eventId }),
            updateMany: async () => {
                throw new Error('Event should not be updated');
            },
        },
        organizer: {
            findUnique: async () => ({
                status: OrganizerStatus.VERIFIED,
                bankAccounts: [{ id: 'bank-id' }],
            }),
        },
        ticketCategory: { count: async () => 1 },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.submit(manager, eventId), (error) => error instanceof AppError && error.code === 'EVENT_END_REQUIRED');
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});

test('category sale window cannot pass the event start time', async () => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        status: EventStatus.PUBLISHED,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    try {
        await assert.rejects(eventsService.createCategory(manager, eventId, {
            name: 'Regular',
            price: 100_000,
            quota: 10,
            maxPerOrder: 4,
            saleStartAt: new Date('2027-01-17T00:00:00.000Z'),
            saleEndAt: new Date('2027-01-23T00:00:00.000Z'),
        }), (error) => error instanceof AppError && error.code === 'INVALID_SALE_WINDOW');
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});

test('published event schedule cannot be changed', async () => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        status: EventStatus.PUBLISHED,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    try {
        await assert.rejects(eventsService.update(manager, eventId, {
            endAt: new Date('2027-01-22T16:00:00.000Z'),
        }), (error) => error instanceof AppError && error.code === 'EVENT_SCHEDULE_LOCKED');
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});

test('published event status override still works without changing dates', async () => {
    let updateData;
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        status: EventStatus.PUBLISHED,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0]({
        organizerMember: { findMany: async () => [{ organizerId }] },
        event: {
            findFirst: async () => ({ id: eventId }),
            updateMany: async (args) => {
                updateData = args.data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId, status: EventStatus.ONGOING }),
        },
        auditLog: { create: async () => ({}) },
    }));
    try {
        const result = await eventsService.update(manager, eventId, { status: EventStatus.ONGOING });
        assert.equal(result.status, EventStatus.ONGOING);
        assert.equal(updateData.status, EventStatus.ONGOING);
        assert.equal(updateData.startAt, undefined);
        assert.equal(updateData.endAt, undefined);
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});

test('draft event can still be edited before publication', async () => {
    let updateData;
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        title: 'Festival Music',
        slug: 'festival-music',
        status: EventStatus.DRAFT,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    const restoreCategory = replaceMethod(prisma.ticketCategory, 'findFirst', async () => null);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0]({
        organizerMember: { findMany: async () => [{ organizerId }] },
        event: {
            findFirst: async () => ({ id: eventId }),
            updateMany: async (args) => {
                updateData = args.data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId, ...updateData }),
        },
        auditLog: { create: async () => ({}) },
    }));
    try {
        const result = await eventsService.update(manager, eventId, {
            title: 'Festival Music',
            venueName: 'Istora Senayan',
            endAt: new Date('2027-01-22T16:00:00.000Z'),
        });
        assert.equal(result.venueName, 'Istora Senayan');
        assert.equal(updateData.venueName, 'Istora Senayan');
        assert.deepEqual(updateData.endAt, new Date('2027-01-22T16:00:00.000Z'));
    }
    finally {
        restoreTransaction();
        restoreCategory();
        restoreEvent();
        restoreMembership();
    }
});

test('draft event edit rejects a start time earlier than a category sale window', async () => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        title: 'Festival Music',
        slug: 'festival-music',
        status: EventStatus.DRAFT,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    const restoreCategory = replaceMethod(prisma.ticketCategory, 'findFirst', async () => ({ name: 'Regular' }));
    try {
        await assert.rejects(eventsService.update(manager, eventId, {
            startAt: new Date('2027-01-20T10:00:00.000Z'),
        }), (error) => error instanceof AppError && error.code === 'INVALID_SALE_WINDOW');
    }
    finally {
        restoreCategory();
        restoreEvent();
        restoreMembership();
    }
});

test('category sale window cannot be changed after the event is published', async () => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({
        id: eventId,
        organizerId,
        status: EventStatus.PUBLISHED,
        startAt: new Date('2027-01-22T10:00:00.000Z'),
        endAt: new Date('2027-01-22T14:00:00.000Z'),
    }));
    try {
        await assert.rejects(eventsService.updateCategory(manager, eventId, 'category-id', {
            saleEndAt: new Date('2027-01-21T00:00:00.000Z'),
        }), (error) => error instanceof AppError && error.code === 'CATEGORY_SALE_WINDOW_LOCKED');
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});
