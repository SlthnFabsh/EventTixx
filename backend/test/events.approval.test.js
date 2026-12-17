import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BankAccountStatus, CommissionScope, EventStatus, OrganizerStatus, RoleName, UserStatus, } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { updateEventSchema } from '../src/modules/events/events.schemas.js';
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
const admin = { ...manager, id: 'admin-id', roleId: 1, role: RoleName.SUPER_ADMIN };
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
test('status-only event updates do not reset Gate account count to its create default', () => {
    assert.deepEqual(updateEventSchema.parse({ status: EventStatus.ONGOING }), {
        status: EventStatus.ONGOING,
    });
});
const draftEvent = {
    id: eventId,
    organizerId,
    status: EventStatus.DRAFT,
    startAt: new Date('2027-01-01T10:00:00.000Z'),
    endAt: new Date('2027-01-01T14:00:00.000Z'),
};
const mockManagedEvent = (event) => {
    const restoreMembership = replaceMethod(prisma.organizerMember, 'findMany', async () => [
        { organizerId },
    ]);
    const restoreEvent = replaceMethod(prisma.event, 'findFirst', async () => event);
    return () => {
        restoreEvent();
        restoreMembership();
    };
};
test('event organizer cannot publish an event directly', async () => {
    const restore = mockManagedEvent(draftEvent);
    try {
        await assert.rejects(eventsService.update(manager, eventId, { status: EventStatus.PUBLISHED }), (error) => error instanceof AppError && error.code === 'EVENT_APPROVAL_REQUIRED');
    }
    finally {
        restore();
    }
});
test('event under review cannot be edited', async () => {
    const restore = mockManagedEvent({ ...draftEvent, status: EventStatus.PENDING_REVIEW });
    try {
        await assert.rejects(eventsService.update(manager, eventId, { title: 'Judul Baru' }), (error) => error instanceof AppError && error.code === 'EVENT_UNDER_REVIEW');
    }
    finally {
        restore();
    }
});
test('submit requires a verified primary bank account', async () => {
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
                bankAccounts: [],
            }),
        },
        ticketCategory: { count: async () => 1 },
    };
    const restoreManaged = mockManagedEvent(draftEvent);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.submit(manager, eventId), (error) => error instanceof AppError && error.code === 'PRIMARY_BANK_REQUIRED');
    }
    finally {
        restoreTransaction();
        restoreManaged();
    }
});
test('submit moves a draft event to pending review', async () => {
    let updateData;
    let updateCount = 0;
    let activationPaid = false;
    const fakeTransaction = {
        organizerMember: { findMany: async () => [{ organizerId }] },
        event: {
            findFirst: async () => ({ id: eventId }),
            updateMany: async (...args) => {
                updateCount += 1;
                updateData = args[0].data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId, status: EventStatus.PENDING_REVIEW }),
        },
        organizer: {
            findUnique: async () => ({
                status: OrganizerStatus.VERIFIED,
                bankAccounts: [{ id: 'bank-id', status: BankAccountStatus.VERIFIED }],
            }),
        },
        eventActivation: {
            findUnique: async () => activationPaid ? { paidAmount: 75000 } : null,
        },
        ticketCategory: { count: async () => 1 },
        auditLog: { create: async () => ({}) },
    };
    const restoreManaged = mockManagedEvent(draftEvent);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(
            eventsService.submit(manager, eventId),
            (error) => error instanceof AppError && error.code === 'EVENT_ACTIVATION_REQUIRED',
        );
        assert.equal(updateCount, 0);
        activationPaid = true;
        const result = await eventsService.submit(manager, eventId);
        assert.equal(result.status, EventStatus.PENDING_REVIEW);
        assert.equal(updateData.status, EventStatus.PENDING_REVIEW);
        assert.ok(updateData.submittedAt instanceof Date);
    }
    finally {
        restoreTransaction();
        restoreManaged();
    }
});
test('approve snapshots the organizer commission rule', async () => {
    let updateData;
    const fakeTransaction = {
        event: {
            findFirst: async () => ({
                ...draftEvent,
                status: EventStatus.PENDING_REVIEW,
            }),
            updateMany: async (...args) => {
                updateData = args[0].data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId, status: EventStatus.PUBLISHED }),
        },
        organizer: {
            findUnique: async () => ({
                status: OrganizerStatus.VERIFIED,
                bankAccounts: [{ id: 'bank-id' }],
            }),
        },
        eventActivation: { findUnique: async () => ({ paidAmount: 75000 }) },
        ticketCategory: { count: async () => 2 },
        commissionRule: {
            findFirst: async (...args) => args[0].where.scope === CommissionScope.ORGANIZER
                ? { rateBps: 700 }
                : null,
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const result = await eventsService.approve(admin, eventId);
        assert.equal(result.status, EventStatus.PUBLISHED);
        assert.equal(updateData.status, EventStatus.PUBLISHED);
        assert.equal(updateData.commissionRateBps, 700);
        assert.equal(updateData.reviewedById, admin.id);
    }
    finally {
        restoreTransaction();
    }
});
test('approve falls back to the default rate when no rule matches', async () => {
    let updateData;
    const fakeTransaction = {
        event: {
            findFirst: async () => ({
                ...draftEvent,
                status: EventStatus.PENDING_REVIEW,
            }),
            updateMany: async (...args) => {
                updateData = args[0].data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId }),
        },
        organizer: {
            findUnique: async () => ({
                status: OrganizerStatus.VERIFIED,
                bankAccounts: [{ id: 'bank-id' }],
            }),
        },
        eventActivation: { findUnique: async () => ({ paidAmount: 75000 }) },
        ticketCategory: { count: async () => 1 },
        commissionRule: { findFirst: async () => null },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await eventsService.approve(admin, eventId);
        assert.equal(updateData.commissionRateBps, 300);
    }
    finally {
        restoreTransaction();
    }
});
test('reject only accepts events under review', async () => {
    const fakeTransaction = {
        event: {
            findFirst: async () => ({ id: eventId, status: EventStatus.PUBLISHED }),
        },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.reject(admin, eventId, 'Poster kurang jelas'), (error) => error instanceof AppError && error.code === 'EVENT_NOT_PENDING_REVIEW');
    }
    finally {
        restoreTransaction();
    }
});
test('deactivate cancels a published event without paid orders and logs the action', async () => {
    let updateData;
    let auditAction;
    const fakeTransaction = {
        event: {
            findFirst: async () => ({ id: eventId, title: 'Konser Uji', status: EventStatus.PUBLISHED }),
            updateMany: async (...args) => {
                updateData = args[0].data;
                return { count: 1 };
            },
            findUnique: async () => ({ id: eventId, status: EventStatus.CANCELLED }),
        },
        order: { count: async () => 0 },
        auditLog: {
            create: async (...args) => {
                auditAction = args[0].data.action;
                return {};
            },
        },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const result = await eventsService.deactivate(admin, eventId);
        assert.equal(result.status, EventStatus.CANCELLED);
        assert.equal(updateData.status, EventStatus.CANCELLED);
        assert.equal(auditAction, 'EVENT_DEACTIVATED');
    }
    finally {
        restoreTransaction();
    }
});
test('deactivate blocks events that still have paid orders', async () => {
    const fakeTransaction = {
        event: {
            findFirst: async () => ({ id: eventId, title: 'Konser Uji', status: EventStatus.PUBLISHED }),
        },
        order: { count: async () => 2 },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(eventsService.deactivate(admin, eventId), (error) => error instanceof AppError && error.code === 'EVENT_HAS_PAID_ORDERS');
    }
    finally {
        restoreTransaction();
    }
});
