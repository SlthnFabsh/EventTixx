import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    assertOtpRequestAllowed,
    assertOtpUsable,
    assertRegistrationTokenUsable,
    cooldownRemainingSeconds,
    generateOtpCode,
    generateRegistrationToken,
    hashOtpCode,
    hashRegistrationToken,
    isOtpCodeMatch,
    OTP_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_MS,
    OTP_TTL_MS,
    REGISTRATION_TOKEN_TTL_MS,
} from '../src/modules/auth/registration-otp.logic.js';
import { AppError } from '../src/utils/app-error.js';

const now = new Date('2026-12-15T08:00:00.000Z');

test('generated OTP is always six digits', () => {
    for (let index = 0; index < 200; index += 1) {
        const code = generateOtpCode();
        assert.match(code, /^[0-9]{6}$/);
    }
});

test('OTP hash matches only the same email and code', () => {
    const code = '123456';
    const hash = hashOtpCode('user@example.com', code);
    assert.equal(hash, hashOtpCode('user@example.com', code));
    assert.notEqual(hash, hashOtpCode('other@example.com', code));
    assert.notEqual(hash, hashOtpCode('user@example.com', '654321'));
    const record = { codeHash: hash };
    assert.equal(isOtpCodeMatch(record, 'user@example.com', code), true);
    assert.equal(isOtpCodeMatch(record, 'user@example.com', '000000'), false);
    assert.equal(isOtpCodeMatch(record, 'other@example.com', code), false);
});

test('OTP request is blocked during resend cooldown', () => {
    const recent = { lastSentAt: new Date(now.getTime() - 10_000) };
    assert.equal(cooldownRemainingSeconds(recent, now), 50);
    assert.throws(() => assertOtpRequestAllowed(recent, now), (error) => error instanceof AppError && error.code === 'OTP_COOLDOWN');
    assert.doesNotThrow(() => assertOtpRequestAllowed(null, now));
    const expired = { lastSentAt: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS) };
    assert.equal(cooldownRemainingSeconds(expired, now), 0);
    assert.doesNotThrow(() => assertOtpRequestAllowed(expired, now));
});

test('OTP is rejected when missing, expired, or out of attempts', () => {
    assert.throws(() => assertOtpUsable(null, now), (error) => error.code === 'OTP_EXPIRED');
    const expired = {
        expiresAt: new Date(now.getTime() - 1),
        attempts: 0,
    };
    assert.throws(() => assertOtpUsable(expired, now), (error) => error.code === 'OTP_EXPIRED');
    const exhausted = {
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        attempts: OTP_MAX_ATTEMPTS,
    };
    assert.throws(() => assertOtpUsable(exhausted, now), (error) => error.code === 'OTP_ATTEMPTS_EXCEEDED');
    const valid = {
        expiresAt: new Date(now.getTime() + 1000),
        attempts: OTP_MAX_ATTEMPTS - 1,
    };
    assert.doesNotThrow(() => assertOtpUsable(valid, now));
});

test('registration token is rejected until verified and after expiry', () => {
    assert.throws(() => assertRegistrationTokenUsable(null, now), (error) => error.code === 'REGISTRATION_TOKEN_INVALID');
    const unverified = {
        verifiedAt: null,
        tokenExpiresAt: new Date(now.getTime() + 1000),
    };
    assert.throws(() => assertRegistrationTokenUsable(unverified, now), (error) => error.code === 'REGISTRATION_TOKEN_INVALID');
    const expired = {
        verifiedAt: new Date(now.getTime() - 1000),
        tokenExpiresAt: new Date(now.getTime() - 1),
    };
    assert.throws(() => assertRegistrationTokenUsable(expired, now), (error) => error.code === 'REGISTRATION_TOKEN_EXPIRED');
    const valid = {
        verifiedAt: new Date(now.getTime() - 1000),
        tokenExpiresAt: new Date(now.getTime() + REGISTRATION_TOKEN_TTL_MS),
    };
    assert.doesNotThrow(() => assertRegistrationTokenUsable(valid, now));
});

test('registration tokens are random and hashed', () => {
    const first = generateRegistrationToken();
    const second = generateRegistrationToken();
    assert.notEqual(first, second);
    assert.equal(hashRegistrationToken(first), hashRegistrationToken(first));
    assert.notEqual(hashRegistrationToken(first), hashRegistrationToken(second));
});
