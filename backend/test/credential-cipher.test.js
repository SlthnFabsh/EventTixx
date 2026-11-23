import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptCredential, encryptCredential } from '../src/lib/credential-cipher.js';

test('account credentials can be decrypted for delivery and reject tampering', () => {
    const encrypted = encryptCredential('random-password', 'test-encryption-secret');

    assert.notEqual(encrypted, 'random-password');
    assert.equal(decryptCredential(encrypted, 'test-encryption-secret'), 'random-password');
    assert.throws(() => decryptCredential(encrypted, 'wrong-secret'));
});
