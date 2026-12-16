import bcrypt from 'bcrypt';
import { RoleName, UserStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';
const userSelect = {
    id: true,
    name: true,
    email: true,
    phone: true,
    status: true,
    pointBalance: true,
    emailVerifiedAt: true,
    createdAt: true,
    role: { select: { id: true, name: true } },
};
export const usersService = {
    async createStaff(input) {
        const existing = await prisma.user.findUnique({
            where: { email: input.email },
        });
        if (existing) {
            throw new AppError('EMAIL_TAKEN', 'Email sudah digunakan', 409);
        }
        const role = await prisma.role.findUnique({
            where: { name: input.role },
        });
        if (!role) {
            throw new AppError('SERVER_ERROR', `Role ${input.role} belum terdaftar`, 500);
        }
        const passwordHash = await bcrypt.hash(input.password, 12);
        const user = await prisma.user.create({
            data: {
                name: input.name,
                email: input.email,
                phone: input.phone,
                passwordHash,
                roleId: role.id,
                emailVerifiedAt: new Date(),
            },
            select: userSelect,
        });
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role.name,
            roleId: user.role.id,
            status: user.status,
            emailVerifiedAt: user.emailVerifiedAt,
            createdAt: user.createdAt,
        };
    },
    async list(query) {
        const where = {
            ...(query.role ? { role: { name: query.role } } : {}),
            ...(query.status ? { status: query.status } : {}),
            ...(query.q
                ? {
                    OR: [
                        { name: { contains: query.q, mode: 'insensitive' } },
                        { email: { contains: query.q, mode: 'insensitive' } },
                        { phone: { contains: query.q, mode: 'insensitive' } },
                    ],
                }
                : {}),
        };
        const [users, total] = await Promise.all([
            prisma.user.findMany({
                where,
                skip: (query.page - 1) * query.limit,
                take: query.limit,
                orderBy: { createdAt: 'desc' },
                select: userSelect,
            }),
            prisma.user.count({ where }),
        ]);
        return {
            items: users.map((user) => ({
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
            })),
            pagination: {
                page: query.page,
                limit: query.limit,
                total,
                totalPages: Math.ceil(total / query.limit),
            },
        };
    },
    async get(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: userSelect,
        });
        if (!user) {
            throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
        }
        return { ...user, role: user.role.name };
    },
    async update(actorId, userId, input) {
        if (userId === actorId &&
            ((input.status && input.status !== UserStatus.ACTIVE) ||
                (input.role && input.role !== RoleName.SUPER_ADMIN))) {
            throw new AppError('CANNOT_CHANGE_OWN_ADMIN_ACCESS', 'Super Admin tidak dapat menonaktifkan atau menurunkan role akunnya sendiri', 409);
        }
        const role = input.role
            ? await prisma.role.findUnique({ where: { name: input.role } })
            : null;
        if (input.role && !role) {
            throw new AppError('ROLE_NOT_FOUND', 'Role tidak ditemukan', 404);
        }
        const passwordHash = input.password
            ? await bcrypt.hash(input.password, 12)
            : undefined;
        const user = await prisma.$transaction(async (tx) => {
            const current = await tx.user.findUnique({
                where: { id: userId },
                select: { email: true },
            });
            if (!current) {
                throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 404);
            }
            const emailChanged = input.email !== undefined && input.email !== current.email;
            const updated = await tx.user.update({
                where: { id: userId },
                data: {
                    ...(input.name !== undefined ? { name: input.name } : {}),
                    ...(input.email !== undefined ? { email: input.email } : {}),
                    ...(emailChanged ? { emailVerifiedAt: null } : {}),
                    ...(input.phone !== undefined ? { phone: input.phone } : {}),
                    ...(input.status !== undefined ? { status: input.status } : {}),
                    ...(passwordHash ? { passwordHash } : {}),
                    ...(role ? { roleId: role.id } : {}),
                },
                select: userSelect,
            });
            if (emailChanged ||
                passwordHash ||
                input.status !== undefined ||
                input.role !== undefined) {
                await tx.refreshToken.updateMany({
                    where: { userId, revokedAt: null },
                    data: { revokedAt: new Date() },
                });
            }
            return updated;
        });
        return { ...user, role: user.role.name };
    },
    async suspend(actorId, userId) {
        if (userId === actorId) {
            throw new AppError('CANNOT_SUSPEND_SELF', 'Super Admin tidak dapat menonaktifkan akunnya sendiri', 409);
        }
        await prisma.user.update({
            where: { id: userId },
            data: { status: UserStatus.SUSPENDED },
        });
    },
};
