import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { eventsService } from '../src/services/events.service.js';
import { AppError } from '../src/utils/app-error.js';
const manager = {
    id: 'manager-id',
    roleId: 2,
    role: RoleName.EVENT_MANAGER,
    email: 'manager@example.com',
    name: 'Manager',
    phone: null,
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};
const superAdmin = {
    ...manager,
    id: 'admin-id',
    roleId: 1,
    role: RoleName.SUPER_ADMIN,
    email: 'admin@example.com',
};
const eventId = '00000000-0000-4000-8000-000000000001';
const categoryId = '00000000-0000-4000-8000-000000000002';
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
test('event manager only queries events from organizers they manage', async () => {
    let query;
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [
        { organizerId: 'org-a' },
    ]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async (...args) => {
        query = args[0];
        return null;
    });
    try {
        await assert.rejects(eventsService.get(manager, eventId), (error) => error instanceof AppError && error.code === 'EVENT_NOT_FOUND');
        assert.deepEqual(query.where, {
            id: eventId,
            deletedAt: null,
            organizerId: { in: ['org-a'] },
        });
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});
test('event manager without organizer membership sees no events', async () => {
    let query;
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => []);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async (...args) => {
        query = args[0];
        return null;
    });
    try {
        await assert.rejects(eventsService.get(manager, eventId), (error) => error instanceof AppError && error.code === 'EVENT_NOT_FOUND');
        assert.deepEqual(query.where, {
            id: eventId,
            deletedAt: null,
            organizerId: { in: [] },
        });
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});
test('super admin reads events across organizers', async () => {
    let query;
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async (...args) => {
        query = args[0];
        return null;
    });
    try {
        await assert.rejects(eventsService.get(superAdmin, eventId), (error) => error instanceof AppError && error.code === 'EVENT_NOT_FOUND');
        assert.deepEqual(query.where, {
            id: eventId,
            deletedAt: null,
        });
    }
    finally {
        restoreEvent();
    }
});
test('category quota cannot fall below sold plus reserved tickets', async () => {
    const fakeTransaction = {
        organizerMember: {
            findMany: async () => [{ organizerId: 'org-a' }],
        },
        event: {
            findFirst: async () => ({ id: eventId }),
        },
        ticketCategory: {
            findFirst: async () => ({
                id: categoryId,
                eventId,
                quota: 10,
                sold: 4,
                reserved: 2,
            }),
            update: async () => {
                throw new Error('Category should not be updated');
            },
        },
    };
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [
        { organizerId: 'org-a' },
    ]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({ id: eventId }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.updateCategory(manager, eventId, categoryId, { quota: 5 }), (error) => error instanceof AppError && error.code === 'QUOTA_BELOW_ALLOCATED');
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});
