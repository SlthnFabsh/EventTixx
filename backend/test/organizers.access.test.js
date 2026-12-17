import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OrganizerMemberRole, OrganizerStatus, RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { getManagedOrganizerIds, managedEventWhere, requireOrganizerRole, resolveOrganizerId, } from '../src/modules/organizers/access.js';
import { AppError } from '../src/utils/app-error.js';
const actor = {
    id: 'manager-id',
    roleId: 2,
    role: RoleName.EVENT_ORGANIZER,
    email: 'manager@example.com',
    name: 'Manager',
    phone: null,
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};
const superAdmin = { ...actor, id: 'admin-id', roleId: 1, role: RoleName.SUPER_ADMIN };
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
test('super admin is not limited to any organizer', async () => {
    assert.equal(await getManagedOrganizerIds(superAdmin), null);
    assert.deepEqual(await managedEventWhere(superAdmin), {});
});
test('manager scope only includes verified organizers where they are owner or manager', async () => {
    let query;
    const restore = replaceMethod(prisma.organizerMember, 'findMany', async (...args) => {
        query = args[0];
        return [{ organizerId: 'org-a' }, { organizerId: 'org-b' }];
    });
    try {
        const ids = await getManagedOrganizerIds(actor);
        assert.deepEqual(ids, ['org-a', 'org-b']);
        assert.deepEqual(query.where, {
            userId: actor.id,
            memberRole: {
                in: [OrganizerMemberRole.OWNER, OrganizerMemberRole.MANAGER],
            },
            organizer: { status: OrganizerStatus.VERIFIED },
        });
        assert.deepEqual(await managedEventWhere(actor), {
            organizerId: { in: ['org-a', 'org-b'] },
        });
    }
    finally {
        restore();
    }
});
test('manager without membership cannot resolve an organizer', async () => {
    const restore = replaceMethod(prisma.organizerMember, 'findFirst', async () => null);
    try {
        await assert.rejects(resolveOrganizerId(actor), (error) => error instanceof AppError && error.code === 'ORGANIZER_REQUIRED');
    }
    finally {
        restore();
    }
});
test('role check rejects actor outside the organizer', async () => {
    const restore = replaceMethod(prisma.organizerMember, 'findFirst', async () => null);
    try {
        await assert.rejects(requireOrganizerRole(actor, 'org-a', [OrganizerMemberRole.OWNER]), (error) => error instanceof AppError && error.code === 'ORGANIZER_FORBIDDEN');
    }
    finally {
        restore();
    }
});
