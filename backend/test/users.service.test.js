import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoleName, UserStatus } from '@prisma/client';
import { deleteUserAccount } from '../src/services/users.service.js';

const actorId = '00000000-0000-4000-8000-000000000001';
const targetId = '00000000-0000-4000-8000-000000000002';

const relationCounts = {
    eventsCreated: 0,
    staffAssignments: 0,
    orders: 0,
    scans: 0,
    pointTransactions: 0,
    voucherRedemptions: 0,
    vouchersCreated: 0,
    auditLogs: 0,
    organizerMemberships: 0,
    verifiedOrganizers: 0,
    bankAccountsCreated: 0,
    bankAccountsVerified: 0,
    commissionRulesCreated: 0,
    eventsReviewed: 0,
    payoutsRequested: 0,
    payoutsApproved: 0,
    refundsRequested: 0,
    refundsApproved: 0,
    ledgerEntriesCreated: 0,
    requestedQuotaChanges: 0,
};

function createTarget(overrides = {}) {
    return {
        id: targetId,
        status: UserStatus.ACTIVE,
        pointBalance: 0,
        role: { name: RoleName.CUSTOMER },
        _count: { ...relationCounts },
        ...overrides,
    };
}

function createTransaction(target, activeSuperAdminCount = 1) {
    let deleted = false;
    const tx = {
        user: {
            findUnique: async () => target,
            count: async () => activeSuperAdminCount,
            delete: async () => {
                deleted = true;
            },
        },
    };
    return { tx, wasDeleted: () => deleted };
}

test('delete removes an unlinked user account', async () => {
    const { tx, wasDeleted } = createTransaction(createTarget());

    await deleteUserAccount(tx, actorId, targetId);

    assert.equal(wasDeleted(), true);
});

test('delete preserves accounts connected to platform records', async () => {
    const { tx, wasDeleted } = createTransaction(createTarget({
        _count: { ...relationCounts, orders: 1 },
    }));

    await assert.rejects(
        deleteUserAccount(tx, actorId, targetId),
        (error) => error.code === 'USER_HAS_RELATED_DATA',
    );
    assert.equal(wasDeleted(), false);
});

test('delete cannot remove the last active super admin', async () => {
    const { tx, wasDeleted } = createTransaction(createTarget({
        role: { name: RoleName.SUPER_ADMIN },
    }), 0);

    await assert.rejects(
        deleteUserAccount(tx, actorId, targetId),
        (error) => error.code === 'CANNOT_DELETE_LAST_SUPER_ADMIN',
    );
    assert.equal(wasDeleted(), false);
});

test('delete cannot remove the requesting account', async () => {
    await assert.rejects(
        deleteUserAccount(createTransaction(createTarget()).tx, actorId, actorId),
        (error) => error.code === 'CANNOT_DELETE_SELF',
    );
});
