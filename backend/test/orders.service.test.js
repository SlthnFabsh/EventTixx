import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DiscountType, TaxBasis } from '@prisma/client';
import { guestOrderSchema, memberOrderSchema, } from '../src/modules/orders/orders.schemas.js';
import { calculateCheckoutPrice } from '../src/modules/orders/checkout-pricing.js';
import { computeVoucherDiscount } from '../src/services/orders.service.js';
const eventId = '00000000-0000-4000-8000-000000000001';
const categoryId = '00000000-0000-4000-8000-000000000002';
test('guest checkout requires buyer details and defaults points to zero', () => {
    const input = {
        eventId,
        items: [{ ticketCategoryId: categoryId, quantity: 1 }],
        attendees: [
            { ticketCategoryId: categoryId, fullName: 'Budi', dateOfBirth: '1990-01-02', gender: 'MALE' },
        ],
        buyer: {
            name: 'Budi',
            email: 'budi@example.com',
            phone: '08123456789',
        },
    };
    assert.equal(guestOrderSchema.parse(input).pointsToUse, 0);
    assert.throws(() => guestOrderSchema.parse({
        eventId,
        items: input.items,
        attendees: input.attendees,
    }));
});
test('member checkout can omit buyer overrides and duplicate categories are rejected', () => {
    assert.equal(memberOrderSchema.parse({
        eventId,
        items: [{ ticketCategoryId: categoryId, quantity: 1 }],
        attendees: [
            { ticketCategoryId: categoryId, fullName: 'Budi', dateOfBirth: '1990-01-02', gender: 'MALE' },
        ],
    }).pointsToUse, 0);
    assert.throws(() => memberOrderSchema.parse({
        eventId,
        items: [
            { ticketCategoryId: categoryId, quantity: 1 },
            { ticketCategoryId: categoryId, quantity: 1 },
        ],
        attendees: [
            { ticketCategoryId: categoryId, fullName: 'Budi', dateOfBirth: '1990-01-02', gender: 'MALE' },
            { ticketCategoryId: categoryId, fullName: 'Sari', dateOfBirth: '1992-03-04', gender: 'FEMALE' },
        ],
    }));
});

test('checkout requires one attendee per ticket', () => {
    const input = {
        eventId,
        items: [{ ticketCategoryId: categoryId, quantity: 2 }],
        buyer: {
            name: 'Budi',
            email: 'budi@example.com',
            phone: '08123456789',
        },
        attendees: [
            { ticketCategoryId: categoryId, fullName: 'Budi', dateOfBirth: '1990-01-02', gender: 'MALE' },
            { ticketCategoryId: categoryId, fullName: 'Sari', dateOfBirth: '1992-03-04', gender: 'FEMALE' },
        ],
    };
    assert.equal(guestOrderSchema.parse(input).attendees.length, 2);
    assert.equal(guestOrderSchema.safeParse({
        ...input,
        attendees: undefined,
    }).success, false);
    assert.throws(() => guestOrderSchema.parse({ ...input, attendees: input.attendees.slice(0, 1) }));
    assert.throws(() => guestOrderSchema.parse({
        ...input,
        attendees: [{ ...input.attendees[0], dateOfBirth: '2099-01-01' }, input.attendees[1]],
    }));
});

test('checkout pricing uses configured rates and the stored tax basis', () => {
    const settings = {
        serviceFeeRateBps: 250,
        localTaxRateBps: 1000,
        taxBasis: TaxBasis.TICKET_SUBTOTAL,
        protectionEnabled: false,
        protectionAmount: 10000,
    };
    assert.deepEqual(calculateCheckoutPrice({
        subtotal: 300_000,
        discountAmount: 0,
        pointsDiscountAmount: 0,
        ticketCount: 1,
        settings,
    }), {
        serviceFeeAmount: 7_500,
        localTaxAmount: 30_000,
        protectionAmount: 0,
        totalAmount: 337_500,
        taxBasis: TaxBasis.TICKET_SUBTOTAL,
    });
    assert.deepEqual(calculateCheckoutPrice({
        subtotal: 300_000,
        discountAmount: 50_000,
        pointsDiscountAmount: 0,
        ticketCount: 1,
        settings: { ...settings, protectionEnabled: true },
        protectionSelected: true,
    }).protectionAmount, 10_000);
    assert.throws(() => calculateCheckoutPrice({
        subtotal: 300_000,
        discountAmount: 0,
        pointsDiscountAmount: 0,
        ticketCount: 1,
        settings,
        protectionSelected: true,
    }));
});
test('voucher discount uses server-side percentage and fixed caps', () => {
    assert.equal(computeVoucherDiscount({
        discountType: DiscountType.PERCENT,
        discountValue: 10,
        maxDiscount: 50,
    }, 1_000), 50);
    assert.equal(computeVoucherDiscount({
        discountType: DiscountType.FIXED,
        discountValue: 1_500,
        maxDiscount: null,
    }, 1_000), 1_000);
});
