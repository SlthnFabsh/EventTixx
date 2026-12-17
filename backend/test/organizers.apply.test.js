import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrganizerMemberRole, OrganizerStatus, RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { organizersService } from '../src/services/organizers.service.js';
import { AppError } from '../src/utils/app-error.js';
import { applyOrganizerSchema, reviewOrganizerSchema } from '../src/modules/organizers/organizers.schemas.js';

const organizerAccount = {
    id: 'organizer-user-id',
    roleId: 2,
    role: RoleName.EVENT_ORGANIZER,
    email: 'organizer@example.com',
    name: 'Organizer',
    phone: '08123456789',
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};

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

test('apply schema requires accepted terms and a valid organizer name', () => {
    assert.equal(applyOrganizerSchema.safeParse({ name: 'Konser Nusantara' }).success, false);
    assert.equal(applyOrganizerSchema.safeParse({ name: 'K', acceptedTerms: true }).success, false);
    assert.equal(applyOrganizerSchema.safeParse({ name: 'Konser Nusantara', acceptedTerms: true }).success, true);
    assert.equal(applyOrganizerSchema.safeParse({ name: 'Konser Nusantara', acceptedTerms: true, phone: '123' }).success, false);
});

test('review schema accepts an optional rejection reason', () => {
    assert.deepEqual(reviewOrganizerSchema.parse({ status: OrganizerStatus.SUSPENDED }), { status: OrganizerStatus.SUSPENDED });
    assert.deepEqual(reviewOrganizerSchema.parse({ status: OrganizerStatus.SUSPENDED, reason: 'Data belum lengkap' }), {
        status: OrganizerStatus.SUSPENDED,
        reason: 'Data belum lengkap',
    });
    assert.equal(reviewOrganizerSchema.safeParse({ status: OrganizerStatus.SUSPENDED, reason: 'x'.repeat(501) }).success, false);
});

test('apply rejects a user who already has a pending organizer application', async () => {
    const restore = replaceMethod(prisma.organizerMember, 'findFirst', async () => ({
        memberRole: OrganizerMemberRole.OWNER,
        organizer: { id: 'org-id', name: 'Org', slug: 'org', status: OrganizerStatus.PENDING },
    }));
    try {
        await assert.rejects(
            organizersService.apply(organizerAccount, { name: 'Org Baru', acceptedTerms: true }),
            (error) => error instanceof AppError
                && error.code === 'ORGANIZER_ALREADY_EXISTS'
                && error.message === 'Pengajuan organizer Anda sedang ditinjau admin',
        );
    }
    finally {
        restore();
    }
});

test('apply rejects customer accounts', async () => {
    const restore = replaceMethod(prisma.organizerMember, 'findFirst', async () => null);
    try {
        await assert.rejects(
            organizersService.apply({ ...organizerAccount, role: RoleName.CUSTOMER }, { name: 'Org Baru', acceptedTerms: true }),
            (error) => error instanceof AppError && error.code === 'ROLE_NOT_ALLOWED',
        );
    }
    finally {
        restore();
    }
});

test('admin verify promotes customer owners to EVENT_ORGANIZER', async () => {
    let promoted;
    const fakeTransaction = {
        role: {
            findUnique: async () => ({ id: 2 }),
        },
        user: {
            updateMany: async (args) => {
                promoted = args;
                return { count: 1 };
            },
        },
        organizer: {
            update: async (args) => ({ id: 'org-id', name: 'Org', ...args.data }),
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreOrganizer = replaceMethod(prisma.organizer, 'findUnique', async () => ({
        id: 'org-id',
        name: 'Org',
        status: OrganizerStatus.VERIFIED,
        members: [
            {
                user: {
                    id: 'legacy-customer-id',
                    name: 'Legacy Customer',
                    email: 'legacy-customer@example.com',
                    role: { name: RoleName.CUSTOMER },
                },
            },
        ],
    }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const updated = await organizersService.adminVerify({ id: 'admin-id', role: RoleName.SUPER_ADMIN }, 'org-id');
        assert.equal(updated.status, OrganizerStatus.VERIFIED);
        assert.deepEqual(promoted, {
            where: { id: { in: ['legacy-customer-id'] } },
            data: { roleId: 2 },
        });
    }
    finally {
        restoreOrganizer();
        restoreTransaction();
    }
});

test('resetting an organizer to PENDING clears verification fields', async () => {
    let updateArgs;
    const fakeTransaction = {
        organizer: {
            update: async (args) => {
                updateArgs = args;
                return { id: 'org-id', ...args.data };
            },
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreOrganizer = replaceMethod(prisma.organizer, 'findUnique', async () => ({
        id: 'org-id',
        name: 'Org',
        status: OrganizerStatus.VERIFIED,
        members: [],
    }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await organizersService.adminSetStatus({ id: 'admin-id', role: RoleName.SUPER_ADMIN }, 'org-id', OrganizerStatus.PENDING);
        assert.equal(updateArgs.data.status, OrganizerStatus.PENDING);
        assert.equal(updateArgs.data.verifiedAt, null);
        assert.equal(updateArgs.data.verifiedById, null);
    }
    finally {
        restoreOrganizer();
        restoreTransaction();
    }
});
