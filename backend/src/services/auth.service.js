import bcrypt from 'bcrypt';
import { RoleName } from '@prisma/client';
import { createEmailVerificationToken, readEmailVerificationToken, } from '../lib/email-verification.js';
import { sendRegistrationOtpEmail, sendVerificationEmail } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { generateRefreshToken, hashToken, signAccessToken, } from '../lib/jwt.js';
import { getRolePermissions } from '../lib/rbac.js';
import { AppError } from '../utils/app-error.js';
import { assertOtpRequestAllowed, assertOtpUsable, assertRegistrationTokenUsable, generateOtpCode, generateRegistrationToken, hashOtpCode, hashRegistrationToken, isOtpCodeMatch, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_TTL_MS, REGISTRATION_TOKEN_TTL_MS, } from '../modules/auth/registration-otp.logic.js';
const formatUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role.name,
    roleId: user.role.id,
    status: user.status,
    pointBalance: user.pointBalance,
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
});
export const authService = {
    async requestRegistrationOtp(email) {
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
            throw new AppError('EMAIL_TAKEN', 'Email sudah terdaftar. Silakan masuk.', 409);
        }
        const now = new Date();
        const current = await prisma.registrationOtp.findUnique({ where: { email } });
        assertOtpRequestAllowed(current, now);
        const code = generateOtpCode();
        const record = {
            codeHash: hashOtpCode(email, code),
            attempts: 0,
            expiresAt: new Date(now.getTime() + OTP_TTL_MS),
            lastSentAt: now,
            verifiedAt: null,
            tokenHash: null,
            tokenExpiresAt: null,
        };
        await prisma.registrationOtp.upsert({
            where: { email },
            update: record,
            create: { email, ...record },
        });
        const emailResult = await sendRegistrationOtpEmail({
            email,
            code,
            expiresMinutes: Math.round(OTP_TTL_MS / 60000),
        });
        return {
            sent: emailResult.sent,
            expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
            resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
        };
    },
    async verifyRegistrationOtp(email, code) {
        const now = new Date();
        const record = await prisma.registrationOtp.findUnique({ where: { email } });
        assertOtpUsable(record, now);
        if (!isOtpCodeMatch(record, email, code)) {
            const updated = await prisma.registrationOtp.update({
                where: { email },
                data: { attempts: { increment: 1 } },
                select: { attempts: true },
            });
            const remaining = Math.max(0, OTP_MAX_ATTEMPTS - updated.attempts);
            throw new AppError('OTP_INVALID', remaining > 0
                ? `Kode OTP salah. Sisa percobaan: ${remaining}`
                : 'Kode OTP salah. Minta kode baru.', 400);
        }
        const registrationToken = generateRegistrationToken();
        await prisma.registrationOtp.update({
            where: { email },
            data: {
                verifiedAt: now,
                tokenHash: hashRegistrationToken(registrationToken),
                tokenExpiresAt: new Date(now.getTime() + REGISTRATION_TOKEN_TTL_MS),
            },
        });
        return {
            registrationToken,
            expiresInSeconds: Math.round(REGISTRATION_TOKEN_TTL_MS / 1000),
        };
    },
    async completeRegistration(input) {
        const now = new Date();
        const record = await prisma.registrationOtp.findUnique({
            where: { tokenHash: hashRegistrationToken(input.registrationToken) },
        });
        assertRegistrationTokenUsable(record, now);
        const email = record.email;
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
            throw new AppError('EMAIL_TAKEN', 'Email sudah terdaftar', 409);
        }
        const accountRole = await prisma.role.findUnique({
            where: {
                name: input.accountType === RoleName.EVENT_ORGANIZER
                    ? RoleName.EVENT_ORGANIZER
                    : RoleName.CUSTOMER,
            },
        });
        if (!accountRole) {
            throw new AppError('SERVER_ERROR', 'Role akun belum ter-seed', 500);
        }
        const passwordHash = await bcrypt.hash(input.password, 12);
        const { token: refreshToken, tokenHash: refreshTokenHash, expiresAt } = generateRefreshToken();
        const user = await prisma.$transaction(async (tx) => {
            const created = await tx.user.create({
                data: {
                    name: input.name,
                    email,
                    phone: input.phone,
                    passwordHash,
                    roleId: accountRole.id,
                    emailVerifiedAt: now,
                },
                include: { role: true },
            });
            if (input.accountType !== RoleName.EVENT_ORGANIZER) {
                await tx.order.updateMany({
                    where: { userId: null, buyerEmail: email },
                    data: { userId: created.id },
                });
            }
            await tx.registrationOtp.deleteMany({ where: { id: record.id } });
            await tx.refreshToken.create({
                data: {
                    userId: created.id,
                    tokenHash: refreshTokenHash,
                    expiresAt,
                },
            });
            return created;
        });
        const accessToken = signAccessToken({
            sub: user.id,
            role: user.role.name,
            email: user.email,
        });
        const permissions = await getRolePermissions(user.roleId);
        return {
            user: formatUser(user),
            permissions,
            accessToken,
            refreshToken,
        };
    },
    async resendVerificationEmail(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, email: true, emailVerifiedAt: true },
        });
        if (!user) {
            throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
        }
        if (user.emailVerifiedAt) {
            throw new AppError('EMAIL_ALREADY_VERIFIED', 'Email sudah terverifikasi', 409);
        }
        return sendVerificationEmail({ id: user.id, name: user.name, email: user.email }, createEmailVerificationToken(user));
    },
    async verifyEmail(token) {
        const payload = readEmailVerificationToken(token);
        return prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({
                where: { id: payload.userId },
                select: { id: true, email: true, emailVerifiedAt: true },
            });
            if (!user || user.email !== payload.email) {
                throw new AppError('EMAIL_VERIFICATION_INVALID', 'Tautan verifikasi email tidak valid', 400);
            }
            if (!user.emailVerifiedAt) {
                await tx.user.update({
                    where: { id: user.id },
                    data: { emailVerifiedAt: new Date() },
                });
            }
            const claimed = await tx.order.updateMany({
                where: { userId: null, buyerEmail: user.email },
                data: { userId: user.id },
            });
            return { emailVerified: true, claimedOrders: claimed.count };
        });
    },
    async login(input) {
        const user = await prisma.user.findUnique({
            where: { email: input.email },
            include: { role: true },
        });
        if (!user) {
            throw new AppError('INVALID_CREDENTIALS', 'Email atau password salah', 401);
        }
        if (user.status === 'SUSPENDED') {
            throw new AppError('ACCOUNT_SUSPENDED', 'Akun Anda ditangguhkan. Silakan hubungi admin.', 403);
        }
        const valid = await bcrypt.compare(input.password, user.passwordHash);
        if (!valid) {
            throw new AppError('INVALID_CREDENTIALS', 'Email atau password salah', 401);
        }
        const accessToken = signAccessToken({
            sub: user.id,
            role: user.role.name,
            email: user.email,
        });
        const { token: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await prisma.refreshToken.create({
            data: {
                userId: user.id,
                tokenHash,
                expiresAt,
            },
        });
        const permissions = await getRolePermissions(user.roleId);
        return {
            user: formatUser(user),
            permissions,
            accessToken,
            refreshToken,
        };
    },
    async refresh(rawToken) {
        const tokenHash = hashToken(rawToken);
        const record = await prisma.refreshToken.findUnique({
            where: { tokenHash },
            include: { user: { include: { role: true } } },
        });
        const now = new Date();
        if (!record || record.revokedAt !== null || record.expiresAt <= now) {
            throw new AppError('TOKEN_INVALID', 'Refresh token tidak valid atau telah kedaluwarsa', 401);
        }
        if (record.user.status === 'SUSPENDED') {
            throw new AppError('ACCOUNT_SUSPENDED', 'Akun telah ditangguhkan', 403);
        }
        const { token: nextRefreshToken, tokenHash: nextHash, expiresAt: nextExpiresAt } = generateRefreshToken();
        await prisma.$transaction(async (tx) => {
            const rotatedAt = new Date();
            const revoked = await tx.refreshToken.updateMany({
                where: {
                    id: record.id,
                    revokedAt: null,
                    expiresAt: { gt: rotatedAt },
                },
                data: { revokedAt: rotatedAt },
            });
            if (revoked.count !== 1) {
                throw new AppError('TOKEN_INVALID', 'Refresh token tidak valid atau telah kedaluwarsa', 401);
            }
            await tx.refreshToken.create({
                data: {
                    userId: record.userId,
                    tokenHash: nextHash,
                    expiresAt: nextExpiresAt,
                },
            });
        });
        const nextAccessToken = signAccessToken({
            sub: record.user.id,
            role: record.user.role.name,
            email: record.user.email,
        });
        const permissions = await getRolePermissions(record.user.roleId);
        return {
            accessToken: nextAccessToken,
            refreshToken: nextRefreshToken,
            user: formatUser(record.user),
            permissions,
        };
    },
    async logout(rawToken) {
        if (!rawToken)
            return;
        const tokenHash = hashToken(rawToken);
        await prisma.refreshToken.updateMany({
            where: { tokenHash, revokedAt: null },
            data: { revokedAt: new Date() },
        });
    },
    async getMe(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { role: true },
        });
        if (!user) {
            throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
        }
        const [permissions, membership] = await Promise.all([
            getRolePermissions(user.roleId),
            prisma.organizerMember.findFirst({
                where: { userId },
                orderBy: { createdAt: 'asc' },
                select: {
                    memberRole: true,
                    organizer: {
                        select: { id: true, name: true, slug: true, status: true },
                    },
                },
            }),
        ]);
        return {
            user: formatUser(user),
            permissions,
            organizer: membership
                ? { ...membership.organizer, memberRole: membership.memberRole }
                : null,
        };
    },
    async updateMe(userId, input) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
        }
        let passwordHash;
        if (input.newPassword) {
            const match = await bcrypt.compare(input.oldPassword ?? '', user.passwordHash);
            if (!match) {
                throw new AppError('PASSWORD_MISMATCH', 'Password lama tidak cocok', 400);
            }
            passwordHash = await bcrypt.hash(input.newPassword, 12);
        }
        const updated = await prisma.user.update({
            where: { id: userId },
            data: {
                ...(input.name ? { name: input.name } : {}),
                ...(input.phone !== undefined ? { phone: input.phone } : {}),
                ...(passwordHash ? { passwordHash } : {}),
            },
            include: { role: true },
        });
        return formatUser(updated);
    },
};