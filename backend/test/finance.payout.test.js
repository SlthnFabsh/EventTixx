import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventStatus, LedgerEntryType, OrganizerMemberRole, PayoutStatus, RoleName, UserStatus, } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { financeService } from '../src/services/finance.service.js';
import { AppError } from '../src/utils/app-error.js';
const actor = {
    id: 'manager-id',
    roleId: 2,
    role: RoleName.EVENT_MANAGER,
    email: 'manager@example.com',
    name: 'Manager',
    phone: null,
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};
const eventId = '00000000-0000-4000-8000-000000000001';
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
const mockMembership = () => replaceMethod(prisma.organizerMember, 'findFirst', async () => ({
    organizerId: 'org-id',
    userId: actor.id,
    memberRole: OrganizerMemberRole.OWNER,
}));
const ledgerGrouped = (sale, commission) => [
    { entryType: LedgerEntryType.SALE, _sum: { amount: sale } },
    { entryType: LedgerEntryType.COMMISSION, _sum: { amount: -commission } },
];
test('payout request requires a finished event', async () => {
    const fakeTransaction = {
        event: {
            findUnique: async () => ({
                id: eventId,
                title: 'Event',
                status: EventStatus.PUBLISHED,
                organizerId: 'org-id',
            }),
        },
    };
    const restoreMembership = mockMembership();
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(financeService.requestPayout(actor, { eventId }), (error) => error instanceof AppError && error.code === 'EVENT_NOT_FINISHED');
    }
    finally {
        restoreTransaction();
        restoreMembership();
    }
});
test('payout request allocates each settled order', async () => {
    let payoutData;
    let allocations;
    const fakeTransaction = {
        event: {
            findUnique: async () => ({
                id: eventId,
                title: 'Event',
                status: EventStatus.FINISHED,
                organizerId: 'org-id',
            }),
        },
        order: {
            count: async () => 0,
            findMany: async () => [
                { id: 'order-1', organizerNetAmount: 712500 },
                { id: 'order-2', organizerNetAmount: 237500 },
            ],
        },
        refund: { count: async () => 0 },
        payout: {
            findFirst: async () => null,
            create: async (...args) => {
                payoutData = args[0].data;
                return { id: 'payout-id', payoutCode: payoutData.payoutCode };
            },
            findUnique: async () => ({ id: 'payout-id', status: PayoutStatus.REQUESTED }),
        },
        organizerBankAccount: {
            findFirst: async () => ({ id: 'bank-id' }),
        },
        payoutAllocation: {
            createMany: async (...args) => {
                allocations = args[0].data;
                return { count: allocations.length };
            },
        },
        financialLedgerEntry: {
            groupBy: async () => ledgerGrouped(1000000, 50000),
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreMembership = mockMembership();
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const payout = await financeService.requestPayout(actor, { eventId });
        assert.equal(payout.id, 'payout-id');
        assert.equal(payoutData.netAmount, 950000);
        assert.equal(payoutData.grossSales, 1000000);
        assert.equal(payoutData.commissionTotal, 50000);
        assert.equal(payoutData.bankAccountId, 'bank-id');
        assert.deepEqual(allocations.map((row) => [row.orderId, row.amount]), [
            ['order-1', 712500],
            ['order-2', 237500],
        ]);
    }
    finally {
        restoreTransaction();
        restoreMembership();
    }
});
test('payout request rejects when the ledger cannot cover the net amount', async () => {
    const fakeTransaction = {
        event: {
            findUnique: async () => ({
                id: eventId,
                title: 'Event',
                status: EventStatus.FINISHED,
                organizerId: 'org-id',
            }),
        },
        order: {
            count: async () => 0,
            findMany: async () => [{ id: 'order-1', organizerNetAmount: 500000 }],
        },
        refund: { count: async () => 0 },
        payout: { findFirst: async () => null },
        organizerBankAccount: { findFirst: async () => ({ id: 'bank-id' }) },
        financialLedgerEntry: {
            groupBy: async () => ledgerGrouped(400000, 20000),
        },
    };
    const restoreMembership = mockMembership();
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(financeService.requestPayout(actor, { eventId }), (error) => error instanceof AppError && error.code === 'PAYOUT_BALANCE_MISMATCH');
    }
    finally {
        restoreTransaction();
        restoreMembership();
    }
});
test('mark paid writes a negative payout ledger entry', async () => {
    let ledgerEntry;
    const fakeTransaction = {
        payout: {
            findUnique: async () => ({
                id: 'payout-id',
                status: PayoutStatus.APPROVED,
                eventId,
                organizerId: 'org-id',
                netAmount: 100000,
                payoutCode: 'PO-TEST-1',
            }),
            updateMany: async () => ({ count: 1 }),
        },
        financialLedgerEntry: {
            groupBy: async () => ledgerGrouped(100000, 0),
            create: async (...args) => {
                ledgerEntry = args[0].data;
                return {};
            },
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await financeService.markPayoutPaid(actor, 'payout-id', { providerRef: 'TRF-123' });
        assert.equal(ledgerEntry.entryType, LedgerEntryType.PAYOUT);
        assert.equal(ledgerEntry.amount, -100000);
        assert.equal(ledgerEntry.payoutId, 'payout-id');
    }
    finally {
        restoreTransaction();
    }
});
test('mark paid rejects a payout that is not approved', async () => {
    const fakeTransaction = {
        payout: {
            findUnique: async () => ({
                id: 'payout-id',
                status: PayoutStatus.REQUESTED,
                eventId,
                organizerId: 'org-id',
                netAmount: 100000,
                payoutCode: 'PO-TEST-2',
            }),
        },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(financeService.markPayoutPaid(actor, 'payout-id', { providerRef: 'TRF-123' }), (error) => error instanceof AppError && error.code === 'INVALID_PAYOUT_TRANSITION');
    }
    finally {
        restoreTransaction();
    }
});
test('rejecting a payout releases its order allocations', async () => {
    let released;
    let reads = 0;
    const fakeTransaction = {
        payout: {
            findUnique: async () => {
                reads += 1;
                return reads === 1
                    ? { id: 'payout-id', status: PayoutStatus.REQUESTED, payoutCode: 'PO-TEST-4' }
                    : { id: 'payout-id', status: PayoutStatus.REJECTED };
            },
            updateMany: async () => ({ count: 1 }),
        },
        payoutAllocation: {
            deleteMany: async (...args) => {
                released = args[0].where;
                return { count: 1 };
            },
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const payout = await financeService.rejectPayout(actor, 'payout-id', 'Rekening perlu dikonfirmasi');
        assert.equal(payout.status, PayoutStatus.REJECTED);
        assert.deepEqual(released, { payoutId: 'payout-id' });
    }
    finally {
        restoreTransaction();
    }
});
test('approve rejects a payout that is already paid', async () => {    const fakeTransaction = {
        payout: {
            findUnique: async () => ({
                id: 'payout-id',
                status: PayoutStatus.PAID,
                eventId,
                netAmount: 100000,
                payoutCode: 'PO-TEST-3',
            }),
        },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(financeService.approvePayout(actor, 'payout-id'), (error) => error instanceof AppError && error.code === 'INVALID_PAYOUT_TRANSITION');
    }
    finally {
        restoreTransaction();
    }
});
