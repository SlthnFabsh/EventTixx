import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventStatus, RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { eventsService } from '../src/services/events.service.js';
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
test('event organizer only queries events from organizers they manage', async () => {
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
test('event organizer without organizer membership sees no events', async () => {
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
        $queryRaw: async () => [{ id: eventId }],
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
        eventActivationPayment: { findFirst: async () => null },
        eventActivation: { findUnique: async () => null },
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
test('listGateOfficers returns only active gate officer accounts', async () => {
    let query;
    const restore = replaceMethod(prisma.user, 'findMany', async (args) => {
        query = args;
        return [{ id: 'gate-id', name: 'Gate Officer', email: 'gate@example.com' }];
    });
    try {
        const result = await eventsService.listGateOfficers();
        assert.deepEqual(query.where, {
            role: { name: RoleName.GATE_OFFICER },
            status: UserStatus.ACTIVE,
        });
        assert.deepEqual(query.select, { id: true, name: true, email: true });
        assert.equal(result.length, 1);
    }
    finally {
        restore();
    }
});
test('event list includes assigned gate officers', async () => {
    let query;
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId: 'org-a' }]);
    const restoreEvent = replaceMethod(prisma.event, 'findMany', async (args) => {
        query = args;
        return [];
    });
    try {
        await eventsService.list(manager);
        assert.deepEqual(query.where, { deletedAt: null, organizerId: { in: ['org-a'] } });
        assert.deepEqual(query.include.staff.include.user.select, {
            id: true,
            name: true,
            email: true,
            status: true,
        });
        assert.deepEqual(query.include._count, {
            select: { categories: true, vouchers: true },
        });
    }
    finally {
        restoreEvent();
        restoreMembership();
    }
});
test('admin list previews the effective commission for an unapproved event', async () => {
    const pendingEvent = {
        id: eventId,
        status: EventStatus.PENDING_REVIEW,
        commissionRateBps: 0,
        organizer: { id: 'organizer-id', name: 'Organizer', slug: 'organizer' },
    };
    const restoreEvents = replaceMethod(prisma.event, 'findMany', async () => [pendingEvent]);
    const restoreCount = replaceMethod(prisma.event, 'count', async () => 1);
    const restoreRules = replaceMethod(prisma.commissionRule, 'findFirst', async ({ where }) =>
        where.scope === 'GLOBAL' ? { rateBps: 300 } : null,
    );
    try {
        const result = await eventsService.adminList({ page: 1, limit: 10 });
        assert.equal(result.items[0].commissionRateBps, 300);
    }
    finally {
        restoreRules();
        restoreCount();
        restoreEvents();
    }
});
test('assignGateOfficer rejects a user without the gate officer role', async () => {
    const fakeTransaction = {
        $queryRaw: async () => [{ id: eventId }],
        organizerMember: { findMany: async () => [{ organizerId: 'org-a' }] },
        event: { findFirst: async () => ({ id: eventId }) },
        user: { findUnique: async () => ({ id: 'customer-id', role: { name: RoleName.CUSTOMER } }) },
        eventStaff: {
            upsert: async () => {
                throw new Error('Assignment should not be created');
            },
        },
    };
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId: 'org-a' }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({ id: eventId }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.assignGateOfficer(manager, eventId, 'customer-id'), (error) => error instanceof AppError && error.code === 'INVALID_STAFF_ROLE');
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});
test('assignGateOfficer upserts the event staff assignment', async () => {
    const calls = [];
    const fakeTransaction = {
        $queryRaw: async () => [{ id: eventId }],
        organizerMember: { findMany: async () => [{ organizerId: 'org-a' }] },
        event: {
            findFirst: async () => ({ id: eventId }),
            findUnique: async () => ({ gateAccountCount: 1 }),
        },
        user: { findUnique: async () => ({ id: 'gate-id', role: { name: RoleName.GATE_OFFICER } }) },
        eventActivationPayment: { findFirst: async () => null },
        eventStaff: {
            count: async () => 0,
            findUnique: async () => null,
            upsert: async (args) => {
                calls.push(args);
                return { eventId, userId: 'gate-id' };
            },
        },
    };
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId: 'org-a' }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({ id: eventId }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await eventsService.assignGateOfficer(manager, eventId, 'gate-id');
        assert.deepEqual(calls[0].where, { eventId_userId: { eventId, userId: 'gate-id' } });
        assert.deepEqual(calls[0].create, { eventId, userId: 'gate-id' });
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});
test('unassignGateOfficer removes the event staff assignment', async () => {
    const calls = [];
    const fakeTransaction = {
        organizerMember: { findMany: async () => [{ organizerId: 'org-a' }] },
        event: { findFirst: async () => ({ id: eventId }) },
        eventStaff: {
            deleteMany: async (args) => {
                calls.push(args);
                return { count: 1 };
            },
        },
    };
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [{ organizerId: 'org-a' }]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => ({ id: eventId }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await eventsService.unassignGateOfficer(manager, eventId, 'gate-id');
        assert.deepEqual(calls[0].where, { eventId, userId: 'gate-id' });
    }
    finally {
        restoreTransaction();
        restoreEvent();
        restoreMembership();
    }
});
