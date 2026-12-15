import crypto from 'node:crypto';
import { AppError } from '../../utils/app-error.js';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const REGISTRATION_TOKEN_TTL_MS = 15 * 60 * 1000;

export const generateOtpCode = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');

export const hashOtpCode = (email, code) =>
    crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');

export const generateRegistrationToken = () => crypto.randomBytes(32).toString('hex');

export const hashRegistrationToken = (token) =>
    crypto.createHash('sha256').update(token).digest('hex');

export const cooldownRemainingSeconds = (record, now = new Date()) => {
    if (!record) return 0;
    const elapsed = now.getTime() - record.lastSentAt.getTime();
    if (elapsed >= OTP_RESEND_COOLDOWN_MS) return 0;
    return Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
};

export const assertOtpRequestAllowed = (record, now = new Date()) => {
    const remaining = cooldownRemainingSeconds(record, now);
    if (remaining > 0) {
        throw new AppError(
            'OTP_COOLDOWN',
            `Tunggu ${remaining} detik sebelum meminta kode OTP baru`,
            429,
        );
    }
};

export const assertOtpUsable = (record, now = new Date()) => {
    if (!record || record.expiresAt.getTime() <= now.getTime()) {
        throw new AppError('OTP_EXPIRED', 'Kode OTP sudah kedaluwarsa. Minta kode baru.', 400);
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
        throw new AppError(
            'OTP_ATTEMPTS_EXCEEDED',
            'Terlalu banyak percobaan. Minta kode OTP baru.',
            429,
        );
    }
};

export const isOtpCodeMatch = (record, email, code) => {
    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(hashOtpCode(email, code), 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

export const assertRegistrationTokenUsable = (record, now = new Date()) => {
    if (!record || !record.verifiedAt || !record.tokenExpiresAt) {
        throw new AppError(
            'REGISTRATION_TOKEN_INVALID',
            'Sesi pendaftaran tidak valid. Ulangi verifikasi email.',
            400,
        );
    }
    if (record.tokenExpiresAt.getTime() <= now.getTime()) {
        throw new AppError(
            'REGISTRATION_TOKEN_EXPIRED',
            'Sesi pendaftaran sudah kedaluwarsa. Ulangi verifikasi email.',
            400,
        );
    }
};
