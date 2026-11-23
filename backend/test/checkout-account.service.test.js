import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { test } from 'node:test';
import { decryptCredential } from '../src/lib/credential-cipher.js';
import { provisionPaidGuestAccount } from '../src/services/checkout-account.service.js';

const order = {
    id: 'order-1',
    userId: null,
    buyerName: 'Budi Santoso',
    buyerEmail: 'budi@example.com',
    buyerPhone: '08123456789',
};

test('paid guest receives a customer account and encrypted initial password', async () => {
    let insertedPasswordHash;
    let credential;
    let linkedUserId;
    const tx = {
        role: {
            findUnique: async () => ({ id: 4 }),
        },
        $queryRaw: async (_query, ...values) => {
            insertedPasswordHash = values[5];
            return [{ id: values[0] }];
        },
        order: {
            update: async ({ data }) => {
                linkedUserId = data.userId;
            },
        },
        $executeRaw: async (_query, ...values) => {
            credential = { orderId: values[1], encryptedPassword: values[2] };
        },
    };

    const result = await provisionPaidGuestAccount(tx, order, 'test-encryption-secret');

    assert.equal(result.userId, linkedUserId);
    assert.equal(await bcrypt.compare(
        decryptCredential(credential.encryptedPassword, 'test-encryption-secret'),
        insertedPasswordHash,
    ), true);
    assert.notEqual(credential.encryptedPassword, insertedPasswordHash);
    assert.equal(credential.orderId, order.id);
});

test('existing email stays a guest order without creating or changing an account', async () => {
    let linkedOrder = false;
    let storedCredential = false;
    const tx = {
        role: {
            findUnique: async () => ({ id: 4 }),
        },
        $queryRaw: async () => [],
        order: {
            update: async () => {
                linkedOrder = true;
            },
        },
        $executeRaw: async () => {
            storedCredential = true;
        },
    };

    const result = await provisionPaidGuestAccount(tx, order, 'test-encryption-secret');

    assert.equal(result, order);
    assert.equal(linkedOrder, false);
    assert.equal(storedCredential, false);
});
