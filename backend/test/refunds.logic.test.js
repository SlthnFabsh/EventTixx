import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeCommissionReversal, computeRefundBaseAmount } from '../src/modules/refunds/refund.logic.js';
test('full refund reverses the whole commission', () => {
    assert.equal(computeCommissionReversal(90000, 90000, 4500), 4500);
});
test('partial refund reverses commission proportionally', () => {
    assert.equal(computeCommissionReversal(45000, 90000, 4500), 2250);
    assert.equal(computeCommissionReversal(10000, 90000, 4500), 500);
});
test('reversal never exceeds the recorded commission', () => {
    assert.equal(computeCommissionReversal(200000, 90000, 4500), 4500);
});
test('reversal is zero without a base or commission', () => {
    assert.equal(computeCommissionReversal(0, 90000, 4500), 0);
    assert.equal(computeCommissionReversal(90000, 0, 4500), 0);
    assert.equal(computeCommissionReversal(90000, 90000, 0), 0);
});
test('refund base excludes voucher discount', () => {
    assert.equal(computeRefundBaseAmount({ subtotal: 200000, discountAmount: 50000 }), 150000);
    assert.equal(computeRefundBaseAmount({ subtotal: 0, discountAmount: 0 }), 0);
});
