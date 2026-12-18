import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LedgerEntryType } from '@prisma/client';
import { buildSettlement, computeCommissionAmount } from '../src/modules/finance/settlement.js';
import { financeService } from '../src/services/finance.service.js';
test('commission floors to whole rupiah', () => {
    assert.equal(computeCommissionAmount(100000, 300), 3000);
    assert.equal(computeCommissionAmount(99999, 300), 2999);
    assert.equal(computeCommissionAmount(0, 500), 0);
    assert.equal(computeCommissionAmount(100000, 0), 0);
});
test('settlement uses subtotal for commission and post-voucher for organizer net', () => {
    const settlement = buildSettlement({
        subtotal: 100000,
        discountAmount: 10000,
        rateBps: 300,
    });
    assert.deepEqual(settlement, {
        saleBaseAmount: 90000,
        commissionBaseAmount: 100000,
        baseAmount: 100000,
        commissionAmount: 3000,
        gatewayFeeAmount: 0,
        organizerNetAmount: 87000,
        rateBps: 300,
    });
});
test('settlement deducts gateway fee from the organizer net', () => {
    const settlement = buildSettlement({
        subtotal: 100000,
        discountAmount: 0,
        rateBps: 300,
        gatewayFeeAmount: 2000,
    });
    assert.equal(settlement.commissionAmount, 3000);
    assert.equal(settlement.organizerNetAmount, 95000);
});
test('free tickets produce no commission and no ledger entries', async () => {
    let entries;
    let orderUpdate;
    const fakeTransaction = {
        commissionTransaction: {
            findUnique: async () => null,
            create: async () => ({}),
        },
        event: {
            findUnique: async () => ({ commissionRateBps: 300 }),
        },
        financialLedgerEntry: {
            createMany: async (...args) => {
                entries = args[0].data;
                return { count: entries.length };
            },
        },
        order: {
            update: async (...args) => {
                orderUpdate = args[0].data;
                return {};
            },
        },
    };
    const settlement = await financeService.recordOrderSettlement(fakeTransaction, {
        id: 'order-id',
        orderCode: 'ETX-TEST-1',
        eventId: 'event-id',
        organizerId: 'org-id',
        subtotal: 0,
        discountAmount: 0,
    });
    assert.equal(settlement.commissionAmount, 0);
    assert.equal(settlement.organizerNetAmount, 0);
    assert.equal(entries, undefined);
    assert.equal(orderUpdate.commissionAmount, 0);
    assert.equal(orderUpdate.organizerNetAmount, 0);
});
test('settlement writes sale and commission ledger entries', async () => {
    let entries;
    let orderUpdate;
    const fakeTransaction = {
        commissionTransaction: {
            findUnique: async () => null,
            create: async () => ({}),
        },
        event: {
            findUnique: async () => ({ commissionRateBps: 300 }),
        },
        financialLedgerEntry: {
            createMany: async (...args) => {
                entries = args[0].data;
                return { count: entries.length };
            },
        },
        order: {
            update: async (...args) => {
                orderUpdate = args[0].data;
                return {};
            },
        },
    };
    await financeService.recordOrderSettlement(fakeTransaction, {
        id: 'order-id',
        orderCode: 'ETX-TEST-2',
        eventId: 'event-id',
        organizerId: 'org-id',
        subtotal: 200000,
        discountAmount: 0,
    });
    assert.deepEqual(entries.map((entry) => [entry.entryType, entry.amount]), [
        [LedgerEntryType.SALE, 200000],
        [LedgerEntryType.COMMISSION, -6000],
    ]);
    assert.equal(orderUpdate.commissionAmount, 6000);
    assert.equal(orderUpdate.commissionRateBps, 300);
    assert.equal(orderUpdate.organizerNetAmount, 194000);
});
test('settlement is skipped when the order already has a commission record', async () => {
    const fakeTransaction = {
        commissionTransaction: {
            findUnique: async () => ({ id: 'commission-id' }),
            create: async () => {
                throw new Error('Commission should not be created twice');
            },
        },
        event: {
            findUnique: async () => {
                throw new Error('Event should not be read twice');
            },
        },
        financialLedgerEntry: {
            createMany: async () => {
                throw new Error('Ledger should not be written twice');
            },
        },
        order: {
            update: async () => {
                throw new Error('Order should not be updated twice');
            },
        },
    };
    const settlement = await financeService.recordOrderSettlement(fakeTransaction, {
        id: 'order-id',
        orderCode: 'ETX-TEST-3',
        eventId: 'event-id',
        organizerId: 'org-id',
        subtotal: 100000,
        discountAmount: 0,
    });
    assert.equal(settlement, null);
});
