import bcrypt from 'bcrypt';
import { RoleName } from '@prisma/client';
import { createEmailVerificationToken, readEmailVerificationToken, } from '../lib/email-verification.js';
import { sendVerificationEmail } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { generateRefreshToken, hashToken, signAccessToken, } from '../lib/jwt.js';
import { getRolePermissions } from '../lib/rbac.js';
import { AppError } from '../utils/app-error.js';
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
    async register(input) {
        const existing = await prisma.user.findUnique({
            where: { email: input.email },
        });
        if (existing) {
            throw new AppError('EMAIL_TAKEN', 'Email sudah terdaftar', 409);
        }
        const customerRole = await prisma.role.findUnique({
            where: { name: RoleName.CUSTOMER },
        });
        if (!customerRole) {
            throw new AppError('SERVER_ERROR', 'Role CUSTOMER belum ter-seed', 500);
        }
        const passwordHash = await bcrypt.hash(input.password, 12);
        const user = await prisma.user.create({
            data: {
                name: input.name,
                email: input.email,
                phone: input.phone,
                passwordHash,
                roleId: customerRole.id,
            },
            include: { role: true },
        });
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
        const verificationEmail = await sendVerificationEmail({ id: user.id, name: user.name, email: user.email }, createEmailVerificationToken(user));
        return {
            user: formatUser(user),
            permissions,
            accessToken,
            refreshToken,
            emailVerificationSent: verificationEmail.sent,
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
        const permissions = await getRolePermissions(user.roleId);
        return {
            user: formatUser(user),
            permissions,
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
