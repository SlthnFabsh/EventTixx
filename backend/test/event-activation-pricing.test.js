import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateActivationPrice, getActivationDue } from '../src/modules/events/event-activation-pricing.js';
import { AppError } from '../src/utils/app-error.js';

const settings = {
    gateActivationFee: 150000,
    freeGateAccounts: 5,
    additionalGateFee: 25000,
};

test('activation quote charges the gate fee and additional gate accounts, not ticket quantity', () => {
    const quote = calculateActivationPrice({
        categories: [
            { quota: 1000, isActive: true },
            { quota: 500, isActive: true },
            { quota: 300, isActive: true },
            { quota: 200, isActive: true },
        ],
        gateAccountCount: 8,
        settings,
    });
    assert.equal(quote.ticketQuota, 2000);
    assert.equal(quote.categoryCount, 4);
    assert.equal(quote.ticketFee, 0);
    assert.equal(quote.gateActivationFee, 150000);
    assert.equal(quote.additionalGateFee, 75000);
    assert.equal(quote.totalAmount, 225000);
});

test('ticket quotas above the old package limit have no effect on activation price', () => {
    const quoteFor = (quota) => calculateActivationPrice({
        categories: [{ quota, isActive: true }],
        gateAccountCount: 0,
        settings,
    });
    assert.equal(quoteFor(100).totalAmount, settings.gateActivationFee);
    assert.equal(quoteFor(10001).totalAmount, settings.gateActivationFee);
    assert.equal(quoteFor(10001).ticketFee, 0);
});

test('activation calculation ignores inactive categories and computes gate-fee top-up deltas', () => {
    const quote = calculateActivationPrice({
        categories: [
            { quota: 500, isActive: true },
            { quota: 9000, isActive: false },
        ],
        gateAccountCount: 5,
        settings,
    });
    assert.equal(quote.ticketQuota, 500);
    assert.equal(quote.totalAmount, 150000);
    assert.equal(getActivationDue(225000, 150000), 75000);
    assert.equal(getActivationDue(150000, 250000), 0);
});

test('activation price rejects amounts that do not fit database integer fields', () => {
    assert.throws(() => calculateActivationPrice({
        categories: [],
        gateAccountCount: 1000,
        settings: {
            gateActivationFee: 150000,
            freeGateAccounts: 0,
            additionalGateFee: 100000000,
        },
    }), (error) => error instanceof AppError && error.code === 'ACTIVATION_AMOUNT_INVALID');
});
