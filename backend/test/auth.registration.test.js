import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../src/lib/prisma.js';
import { invalidateRbacCache } from '../src/lib/rbac.js';
import { authService } from '../src/services/auth.service.js';
import { AppError } from '../src/utils/app-error.js';
import {
    completeRegistrationSchema,
    requestRegistrationOtpSchema,
    verifyRegistrationOtpSchema,
} from '../src/modules/auth/auth.schemas.js';
import { hashOtpCode, hashRegistrationToken } from '../src/modules/auth/registration-otp.logic.js';

const replaceMethod = (target, name, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, {
        configurable: true,
        enumerable: descriptor?.enumerable ?? true,
        writable: true,
        value,
    });
    return () => {
        if (descriptor)
            Object.defineProperty(target, name, descriptor);
        else
            Reflect.deleteProperty(target, name);
    };
};

const otpRecord = (overrides = {}) => ({
    id: 'otp-id',
    email: 'new@example.com',
    codeHash: hashOtpCode('new@example.com', '111111'),
    attempts: 0,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    lastSentAt: new Date(Date.now() - 2 * 60 * 1000),
    verifiedAt: null,
    tokenHash: null,
    tokenExpiresAt: null,
    ...overrides,
});

test('registration schemas validate email, OTP format, and password', () => {
    assert.equal(requestRegistrationOtpSchema.parse({ email: ' New@Example.com ' }).email, 'new@example.com');
    assert.equal(requestRegistrationOtpSchema.safeParse({ email: 'bukan-email' }).success, false);
    assert.equal(verifyRegistrationOtpSchema.safeParse({ email: 'a@b.com', code: '12345' }).success, false);
    assert.equal(verifyRegistrationOtpSchema.safeParse({ email: 'a@b.com', code: '123456' }).success, true);
    assert.equal(completeRegistrationSchema.safeParse({
        registrationToken: 'short',
        name: 'New User',
        password: 'password123',
    }).success, false);
    assert.equal(completeRegistrationSchema.safeParse({
        registrationToken: 'a'.repeat(64),
        name: 'New User',
        password: 'short',
    }).success, false);
    const customerRegistration = completeRegistrationSchema.safeParse({
        registrationToken: 'a'.repeat(64),
        name: 'New User',
        phone: '08123456789',
        password: 'password123',
    });
    assert.equal(customerRegistration.success, true);
    assert.equal(customerRegistration.data.accountType, 'CUSTOMER');
    assert.equal(completeRegistrationSchema.safeParse({
        registrationToken: 'a'.repeat(64),
        name: 'New User',
        password: 'password123',
    }).success, false);
    assert.equal(completeRegistrationSchema.safeParse({
        registrationToken: 'a'.repeat(64),
        accountType: 'EVENT_ORGANIZER',
        name: 'Pestapora',
        password: 'password123',
    }).success, true);
});

test('requestRegistrationOtp rejects an email that is already registered', async () => {
    const restore = replaceMethod(prisma.user, 'findUnique', async () => ({ id: 'existing-user' }));
    try {
        await assert.rejects(
            authService.requestRegistrationOtp('existing@example.com'),
            (error) => error instanceof AppError && error.code === 'EMAIL_TAKEN',
        );
    }
    finally {
        restore();
    }
});

test('requestRegistrationOtp enforces the resend cooldown', async () => {
    const restoreUser = replaceMethod(prisma.user, 'findUnique', async () => null);
    const restoreOtp = replaceMethod(prisma.registrationOtp, 'findUnique', async () => otpRecord({
        lastSentAt: new Date(),
    }));
    try {
        await assert.rejects(
            authService.requestRegistrationOtp('new@example.com'),
            (error) => error instanceof AppError && error.code === 'OTP_COOLDOWN',
        );
    }
    finally {
        restoreUser();
        restoreOtp();
    }
});

test('verifyRegistrationOtp increments attempts on a wrong code', async () => {
    let updateArgs;
    const restoreFind = replaceMethod(prisma.registrationOtp, 'findUnique', async () => otpRecord());
    const restoreUpdate = replaceMethod(prisma.registrationOtp, 'update', async (args) => {
        updateArgs = args;
        return { attempts: 1 };
    });
    try {
        await assert.rejects(
            authService.verifyRegistrationOtp('new@example.com', '222222'),
            (error) => error instanceof AppError && error.code === 'OTP_INVALID' && error.message.includes('Sisa percobaan: 4'),
        );
        assert.deepEqual(updateArgs.data, { attempts: { increment: 1 } });
    }
    finally {
        restoreFind();
        restoreUpdate();
    }
});

test('verifyRegistrationOtp returns a token bound to the verified email', async () => {
    let updateArgs;
    const restoreFind = replaceMethod(prisma.registrationOtp, 'findUnique', async () => otpRecord());
    const restoreUpdate = replaceMethod(prisma.registrationOtp, 'update', async (args) => {
        updateArgs = args;
        return {};
    });
    try {
        const result = await authService.verifyRegistrationOtp('new@example.com', '111111');
        assert.match(result.registrationToken, /^[a-f0-9]{64}$/);
        assert.equal(updateArgs.where.email, 'new@example.com');
        assert.ok(updateArgs.data.verifiedAt instanceof Date);
        assert.equal(updateArgs.data.tokenHash, hashRegistrationToken(result.registrationToken));
        assert.ok(updateArgs.data.tokenExpiresAt > new Date());
    }
    finally {
        restoreFind();
        restoreUpdate();
    }
});

test('completeRegistration rejects an unknown registration token', async () => {
    const restore = replaceMethod(prisma.registrationOtp, 'findUnique', async () => null);
    try {
        await assert.rejects(
            authService.completeRegistration({
                registrationToken: 'a'.repeat(64),
                name: 'New User',
                password: 'password123',
            }),
            (error) => error instanceof AppError && error.code === 'REGISTRATION_TOKEN_INVALID',
        );
    }
    finally {
        restore();
    }
});

test('completeRegistration creates a verified customer and signs them in', async () => {
    let createdUser;
    const fakeTransaction = {
        user: {
            create: async (args) => {
                createdUser = args.data;
                return {
                    id: 'user-new',
                    ...args.data,
                    status: 'ACTIVE',
                    pointBalance: 0,
                    createdAt: new Date(),
                    role: { id: 4, name: 'CUSTOMER' },
                };
            },
        },
        order: { updateMany: async () => ({ count: 0 }) },
        registrationOtp: { deleteMany: async () => ({ count: 1 }) },
        refreshToken: { create: async () => ({}) },
    };
    const restoreOtp = replaceMethod(prisma.registrationOtp, 'findUnique', async () => otpRecord({
        verifiedAt: new Date(),
        tokenExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    }));
    const restoreUser = replaceMethod(prisma.user, 'findUnique', async () => null);
    const restoreRole = replaceMethod(prisma.role, 'findUnique', async () => ({ id: 4, name: 'CUSTOMER' }));
    const restorePermissions = replaceMethod(prisma.rolePermission, 'findMany', async () => [
        { roleId: 4, permission: { code: 'order.create' } },
    ]);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const result = await authService.completeRegistration({
            registrationToken: 'a'.repeat(64),
            name: 'New User',
            phone: '08123456789',
            password: 'password123',
        });
        assert.equal(createdUser.email, 'new@example.com');
        assert.equal(createdUser.roleId, 4);
        assert.ok(createdUser.emailVerifiedAt instanceof Date);
        assert.equal(result.user.role, 'CUSTOMER');
        assert.equal(result.user.emailVerifiedAt instanceof Date, true);
        assert.equal(typeof result.accessToken, 'string');
        assert.equal(typeof result.refreshToken, 'string');
        assert.deepEqual(result.permissions, ['order.create']);
    }
    finally {
        restoreOtp();
        restoreUser();
        restoreRole();
        restorePermissions();
        restoreTransaction();
    }
});

test('completeRegistration creates an independent Event Organizer account when selected', async () => {
    let createdUser;
    let orderUpdateCalled = false;
    const fakeTransaction = {
        user: {
            create: async (args) => {
                createdUser = args.data;
                return {
                    id: 'organizer-user-new',
                    ...args.data,
                    status: 'ACTIVE',
                    pointBalance: 0,
                    createdAt: new Date(),
                    role: { id: 2, name: 'EVENT_ORGANIZER' },
                };
            },
        },
        order: {
            updateMany: async () => {
                orderUpdateCalled = true;
                return { count: 0 };
            },
        },
        registrationOtp: { deleteMany: async () => ({ count: 1 }) },
        refreshToken: { create: async () => ({}) },
    };
    const restoreOtp = replaceMethod(prisma.registrationOtp, 'findUnique', async () => otpRecord({
        verifiedAt: new Date(),
        tokenExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    }));
    const restoreUser = replaceMethod(prisma.user, 'findUnique', async () => null);
    const restoreRole = replaceMethod(prisma.role, 'findUnique', async (args) => ({
        id: args.where.name === 'EVENT_ORGANIZER' ? 2 : 4,
        name: args.where.name,
    }));
    const restorePermissions = replaceMethod(prisma.rolePermission, 'findMany', async () => [
        { roleId: 2, permission: { code: 'organizer.manage' } },
    ]);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        invalidateRbacCache();
        const result = await authService.completeRegistration({
            registrationToken: 'a'.repeat(64),
            accountType: 'EVENT_ORGANIZER',
            name: 'Pestapora',
            password: 'password123',
        });
        assert.equal(createdUser.email, 'new@example.com');
        assert.equal(createdUser.name, 'Pestapora');
        assert.equal(createdUser.roleId, 2);
        assert.equal(result.user.role, 'EVENT_ORGANIZER');
        assert.equal(orderUpdateCalled, false);
        assert.deepEqual(result.permissions, ['organizer.manage']);
    }
    finally {
        invalidateRbacCache();
        restoreOtp();
        restoreUser();
        restoreRole();
        restorePermissions();
        restoreTransaction();
    }
});
