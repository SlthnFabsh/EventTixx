import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateActivationPrice, getActivationDue } from '../src/modules/events/event-activation-pricing.js';
import { AppError } from '../src/utils/app-error.js';

const packages = [
    { id: 'one-hundred', name: '1–100', minQuota: 1, maxQuota: 100, price: 75000, sortOrder: 1 },
    { id: 'five-hundred', name: '101–500', minQuota: 101, maxQuota: 500, price: 150000, sortOrder: 2 },
    { id: 'one-thousand', name: '501–1.000', minQuota: 501, maxQuota: 1000, price: 250000, sortOrder: 3 },
    { id: 'three-thousand', name: '1.001–3.000', minQuota: 1001, maxQuota: 3000, price: 450000, sortOrder: 4 },
    { id: 'five-thousand', name: '3.001–5.000', minQuota: 3001, maxQuota: 5000, price: 650000, sortOrder: 5 },
    { id: 'ten-thousand', name: '5.001–10.000', minQuota: 5001, maxQuota: 10000, price: 1000000, sortOrder: 6 },
];

const settings = {
    gateActivationFee: 150000,
    freeGateAccounts: 5,
    additionalGateFee: 25000,
};

test('activation quote combines ticket tiers and paid gate accounts', () => {
    const quote = calculateActivationPrice({
        categories: [
            { quota: 1000, isActive: true },
            { quota: 500, isActive: true },
            { quota: 300, isActive: true },
            { quota: 200, isActive: true },
        ],
        gateAccountCount: 8,
        packages,
        settings,
    });
    assert.equal(quote.ticketQuota, 2000);
    assert.equal(quote.categoryCount, 4);
    assert.equal(quote.ticketFee, 450000);
    assert.equal(quote.gateActivationFee, 150000);
    assert.equal(quote.additionalGateFee, 75000);
    assert.equal(quote.totalAmount, 675000);
});

test('activation tier edges are inclusive and ticket quota above 10,000 needs admin pricing', () => {
    const quoteFor = (quota) => calculateActivationPrice({
        categories: [{ quota, isActive: true }],
        gateAccountCount: 0,
        packages,
        settings,
    });
    assert.equal(quoteFor(100).ticketFee, 75000);
    assert.equal(quoteFor(101).ticketFee, 150000);
    assert.equal(quoteFor(10000).ticketFee, 1000000);
    assert.throws(() => quoteFor(10001), (error) =>
        error instanceof AppError && error.code === 'ACTIVATION_QUOTA_LIMIT');
});

test('activation calculation ignores inactive categories and computes top-up deltas without refunds', () => {
    const quote = calculateActivationPrice({
        categories: [
            { quota: 500, isActive: true },
            { quota: 9000, isActive: false },
        ],
        gateAccountCount: 5,
        packages,
        settings,
    });
    assert.equal(quote.ticketQuota, 500);
    assert.equal(quote.totalAmount, 300000);
    assert.equal(getActivationDue(250000, 150000), 100000);
    assert.equal(getActivationDue(150000, 250000), 0);
});
