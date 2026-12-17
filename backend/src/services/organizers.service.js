import { BankAccountStatus, OrganizerMemberRole, OrganizerStatus, Prisma, RoleName, } from '@prisma/client';
import { sendOrganizerStatusEmail } from '../lib/mailer.js';
import { prisma } from '../lib/prisma.js';
import { requireOrganizerMembership, requireOrganizerRole, } from '../modules/organizers/access.js';
import { AppError } from '../utils/app-error.js';
const ORGANIZER_ADMINS = [OrganizerMemberRole.OWNER, OrganizerMemberRole.MANAGER];
const ORGANIZER_FINANCE = [
    OrganizerMemberRole.OWNER,
    OrganizerMemberRole.MANAGER,
    OrganizerMemberRole.FINANCE,
];
const REQUIRED_ROLE_BY_MEMBER_ROLE = {
    [OrganizerMemberRole.OWNER]: RoleName.EVENT_ORGANIZER,
    [OrganizerMemberRole.MANAGER]: RoleName.EVENT_ORGANIZER,
    [OrganizerMemberRole.FINANCE]: RoleName.EVENT_ORGANIZER,
    [OrganizerMemberRole.GATE]: RoleName.GATE_OFFICER,
};
const organizerDetail = {
    id: true,
    name: true,
    slug: true,
    description: true,
    logoUrl: true,
    contactEmail: true,
    contactPhone: true,
    status: true,
    verifiedAt: true,
    createdAt: true,
    updatedAt: true,
};
const auditOrganizer = (tx, actorId, action, organizerId, metadata) => tx.auditLog.create({
    data: {
        actorId,
        action,
        entity: 'organizer',
        entityId: organizerId,
        metadata,
    },
});
const assertBankAccountExists = (account) => {
    if (!account) {
        throw new AppError('BANK_ACCOUNT_NOT_FOUND', 'Rekening tidak ditemukan', 404);
    }
    return account;
};
const unsetPrimaryAccount = async (tx, organizerId, exceptId) => {
    await tx.organizerBankAccount.updateMany({
        where: {
            organizerId,
            isPrimary: true,
            ...(exceptId ? { id: { not: exceptId } } : {}),
        },
        data: { isPrimary: false },
    });
};
const countOwners = (client, organizerId) => client.organizerMember.count({
    where: { organizerId, memberRole: OrganizerMemberRole.OWNER },
});
export const organizersService = {
    async apply(actor, input) {
        const existing = await prisma.organizerMember.findFirst({
            where: { userId: actor.id },
            orderBy: { createdAt: 'asc' },
            select: {
                memberRole: true,
                organizer: { select: { id: true, name: true, slug: true, status: true } },
            },
        });
        if (existing) {
            const message = existing.organizer.status === OrganizerStatus.PENDING
                ? 'Pengajuan organizer Anda sedang ditinjau admin'
                : 'Akun ini sudah terhubung dengan organizer';
            throw new AppError('ORGANIZER_ALREADY_EXISTS', message, 409);
        }
        if (actor.role !== RoleName.EVENT_ORGANIZER) {
            throw new AppError('ROLE_NOT_ALLOWED', 'Gunakan akun Event Organizer untuk mengajukan organisasi', 403);
        }
        const slugBase = organizerSlugify(input.name);
        let organizer;
        for (let attempt = 0; attempt < 5 && !organizer; attempt += 1) {
            const slug = await findAvailableOrganizerSlug(prisma, slugBase);
            try {
                organizer = await prisma.$transaction(async (tx) => {
                    const created = await tx.organizer.create({
                        data: {
                            name: input.name,
                            slug,
                            contactEmail: actor.email,
                            contactPhone: input.phone ?? actor.phone ?? null,
                            status: OrganizerStatus.PENDING,
                        },
                        select: organizerDetail,
                    });
                    await tx.organizerMember.create({
                        data: {
                            organizerId: created.id,
                            userId: actor.id,
                            memberRole: OrganizerMemberRole.OWNER,
                        },
                    });
                    await auditOrganizer(tx, actor.id, 'ORGANIZER_APPLIED', created.id, {
                        name: created.name,
                        slug: created.slug,
                    });
                    return created;
                });
            }
            catch (error) {
                if (!(error instanceof Prisma.PrismaClientKnownRequestError) ||
                    error.code !== 'P2002') {
                    throw error;
                }
            }
        }
        if (!organizer) {
            throw new AppError('SLUG_CONFLICT', 'Tidak dapat membuat organizer, coba nama lain', 409);
        }
        const email = await sendOrganizerStatusEmail({
            toEmail: actor.email,
            userName: actor.name,
            organizerName: organizer.name,
            status: 'SUBMITTED',
        });
        return { organizer, emailSent: email.sent };
    },
    async getMine(actor) {
        const membership = await requireOrganizerMembership(actor);
        return prisma.organizer.findUnique({
            where: { id: membership.organizerId },
            select: {
                ...organizerDetail,
                members: {
                    select: {
                        userId: true,
                        memberRole: true,
                        createdAt: true,
                        user: { select: { id: true, name: true, email: true, status: true } },
                    },
                    orderBy: { createdAt: 'asc' },
                },
                bankAccounts: {
                    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
                },
            },
        });
    },
    async updateMine(actor, input) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor)).organizerId, ORGANIZER_ADMINS);
        return prisma.$transaction(async (tx) => {
            const updated = await tx.organizer.update({
                where: { id: membership.organizerId },
                data: input,
                select: organizerDetail,
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_UPDATED', updated.id, {
                fields: Object.keys(input),
            });
            return updated;
        });
    },
    async listBankAccounts(actor) {
        const membership = await requireOrganizerMembership(actor, ORGANIZER_FINANCE);
        return prisma.organizerBankAccount.findMany({
            where: { organizerId: membership.organizerId },
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
        });
    },
    async createBankAccount(actor, input) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor, ORGANIZER_FINANCE)).organizerId, ORGANIZER_FINANCE);
        return prisma.$transaction(async (tx) => {
            if (input.isPrimary) {
                await unsetPrimaryAccount(tx, membership.organizerId);
            }
            const account = await tx.organizerBankAccount.create({
                data: {
                    ...input,
                    organizerId: membership.organizerId,
                    createdById: actor.id,
                    status: BankAccountStatus.PENDING,
                },
            });
            await auditOrganizer(tx, actor.id, 'BANK_ACCOUNT_CREATED', membership.organizerId, {
                bankAccountId: account.id,
                bankCode: account.bankCode,
            });
            return account;
        });
    },
    async updateBankAccount(actor, bankAccountId, input) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor, ORGANIZER_FINANCE)).organizerId, ORGANIZER_FINANCE);
        return prisma.$transaction(async (tx) => {
            const current = assertBankAccountExists(await tx.organizerBankAccount.findFirst({
                where: { id: bankAccountId, organizerId: membership.organizerId },
            }));
            if (input.isPrimary) {
                await unsetPrimaryAccount(tx, membership.organizerId, bankAccountId);
            }
            const detailsChanged = ['bankCode', 'bankName', 'accountNumber', 'accountHolderName'].some((field) => input[field] !== undefined && input[field] !== current[field]);
            const account = await tx.organizerBankAccount.update({
                where: { id: bankAccountId },
                data: {
                    ...input,
                    ...(detailsChanged
                        ? {
                            status: BankAccountStatus.PENDING,
                            verifiedAt: null,
                            verifiedById: null,
                        }
                        : {}),
                },
            });
            await auditOrganizer(tx, actor.id, 'BANK_ACCOUNT_UPDATED', membership.organizerId, {
                bankAccountId: account.id,
                fields: Object.keys(input),
            });
            return account;
        });
    },
    async removeBankAccount(actor, bankAccountId) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor, ORGANIZER_FINANCE)).organizerId, ORGANIZER_ADMINS);
        return prisma.$transaction(async (tx) => {
            const current = assertBankAccountExists(await tx.organizerBankAccount.findFirst({
                where: { id: bankAccountId, organizerId: membership.organizerId },
                include: { _count: { select: { payouts: true } } },
            }));
            if (current._count.payouts > 0) {
                throw new AppError('BANK_ACCOUNT_IN_USE', 'Rekening sudah dipakai payout sehingga tidak dapat dihapus', 409);
            }
            await tx.organizerBankAccount.delete({ where: { id: bankAccountId } });
            await auditOrganizer(tx, actor.id, 'BANK_ACCOUNT_DELETED', membership.organizerId, {
                bankAccountId,
                bankCode: current.bankCode,
            });
        });
    },
    async listMembers(actor) {
        const membership = await requireOrganizerMembership(actor);
        return prisma.organizerMember.findMany({
            where: { organizerId: membership.organizerId },
            select: {
                userId: true,
                memberRole: true,
                createdAt: true,
                user: { select: { id: true, name: true, email: true, status: true } },
            },
            orderBy: { createdAt: 'asc' },
        });
    },
    async addMember(actor, input) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor)).organizerId, [OrganizerMemberRole.OWNER]);
        return prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({
                where: { email: input.email },
                select: { id: true, name: true, email: true, role: { select: { name: true } } },
            });
            if (!user) {
                throw new AppError('USER_NOT_FOUND', 'User dengan email tersebut tidak ditemukan', 404);
            }
            const requiredRole = REQUIRED_ROLE_BY_MEMBER_ROLE[input.memberRole];
            if (user.role.name !== requiredRole) {
                throw new AppError('MEMBER_ROLE_MISMATCH', `User harus memiliki role ${requiredRole} untuk menjadi ${input.memberRole}`, 400);
            }
            const existing = await tx.organizerMember.findUnique({
                where: {
                    organizerId_userId: {
                        organizerId: membership.organizerId,
                        userId: user.id,
                    },
                },
            });
            if (existing) {
                throw new AppError('MEMBER_ALREADY_EXISTS', 'User sudah menjadi anggota organizer ini', 409);
            }
            const member = await tx.organizerMember.create({
                data: {
                    organizerId: membership.organizerId,
                    userId: user.id,
                    memberRole: input.memberRole,
                },
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_MEMBER_ADDED', membership.organizerId, {
                userId: user.id,
                memberRole: member.memberRole,
            });
            return { ...member, user: { id: user.id, name: user.name, email: user.email } };
        });
    },
    async updateMemberRole(actor, userId, memberRole) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor)).organizerId, [OrganizerMemberRole.OWNER]);
        return prisma.$transaction(async (tx) => {
            const current = await tx.organizerMember.findUnique({
                where: {
                    organizerId_userId: {
                        organizerId: membership.organizerId,
                        userId,
                    },
                },
            });
            if (!current) {
                throw new AppError('MEMBER_NOT_FOUND', 'Anggota tidak ditemukan', 404);
            }
            if (current.memberRole === OrganizerMemberRole.OWNER &&
                memberRole !== OrganizerMemberRole.OWNER &&
                (await countOwners(tx, membership.organizerId)) <= 1) {
                throw new AppError('LAST_OWNER_REQUIRED', 'Organizer harus memiliki minimal satu owner', 409);
            }
            const requiredRole = REQUIRED_ROLE_BY_MEMBER_ROLE[memberRole];
            const user = await tx.user.findUnique({
                where: { id: userId },
                select: { role: { select: { name: true } } },
            });
            if (!user || user.role.name !== requiredRole) {
                throw new AppError('MEMBER_ROLE_MISMATCH', `User harus memiliki role ${requiredRole} untuk menjadi ${memberRole}`, 400);
            }
            const member = await tx.organizerMember.update({
                where: {
                    organizerId_userId: {
                        organizerId: membership.organizerId,
                        userId,
                    },
                },
                data: { memberRole },
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_MEMBER_UPDATED', membership.organizerId, {
                userId,
                memberRole,
            });
            return member;
        });
    },
    async removeMember(actor, userId) {
        const membership = await requireOrganizerRole(actor, (await requireOrganizerMembership(actor)).organizerId, [OrganizerMemberRole.OWNER]);
        if (userId === actor.id) {
            throw new AppError('SELF_REMOVAL_NOT_ALLOWED', 'Owner tidak dapat mengeluarkan dirinya sendiri', 409);
        }
        return prisma.$transaction(async (tx) => {
            const current = await tx.organizerMember.findUnique({
                where: {
                    organizerId_userId: {
                        organizerId: membership.organizerId,
                        userId,
                    },
                },
            });
            if (!current) {
                throw new AppError('MEMBER_NOT_FOUND', 'Anggota tidak ditemukan', 404);
            }
            if (current.memberRole === OrganizerMemberRole.OWNER &&
                (await countOwners(tx, membership.organizerId)) <= 1) {
                throw new AppError('LAST_OWNER_REQUIRED', 'Organizer harus memiliki minimal satu owner', 409);
            }
            await tx.organizerMember.delete({
                where: {
                    organizerId_userId: {
                        organizerId: membership.organizerId,
                        userId,
                    },
                },
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_MEMBER_REMOVED', membership.organizerId, { userId });
        });
    },
    async adminList(input) {
        const where = {
            ...(input.status ? { status: input.status } : {}),
            ...(input.q
                ? {
                    OR: [
                        { name: { contains: input.q, mode: 'insensitive' } },
                        { contactEmail: { contains: input.q, mode: 'insensitive' } },
                        { slug: { contains: input.q, mode: 'insensitive' } },
                    ],
                }
                : {}),
        };
        const [items, total] = await Promise.all([
            prisma.organizer.findMany({
                where,
                skip: (input.page - 1) * input.limit,
                take: input.limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    ...organizerDetail,
                    _count: { select: { members: true, events: true, bankAccounts: true } },
                },
            }),
            prisma.organizer.count({ where }),
        ]);
        return {
            items,
            pagination: {
                page: input.page,
                limit: input.limit,
                total,
                totalPages: Math.ceil(total / input.limit),
            },
        };
    },
    async adminGet(organizerId) {
        const organizer = await prisma.organizer.findUnique({
            where: { id: organizerId },
            select: {
                ...organizerDetail,
                verifiedBy: { select: { id: true, name: true } },
                members: {
                    select: {
                        userId: true,
                        memberRole: true,
                        createdAt: true,
                        user: { select: { id: true, name: true, email: true, status: true } },
                    },
                    orderBy: { createdAt: 'asc' },
                },
                bankAccounts: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }] },
                _count: { select: { events: true, orders: true } },
            },
        });
        if (!organizer) {
            throw new AppError('ORGANIZER_NOT_FOUND', 'Organizer tidak ditemukan', 404);
        }
        return organizer;
    },
    async adminVerify(actor, organizerId) {
        const organizer = await prisma.organizer.findUnique({
            where: { id: organizerId },
            select: {
                id: true,
                name: true,
                status: true,
                members: {
                    where: { memberRole: OrganizerMemberRole.OWNER },
                    select: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                role: { select: { name: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!organizer) {
            throw new AppError('ORGANIZER_NOT_FOUND', 'Organizer tidak ditemukan', 404);
        }
        if (organizer.status === OrganizerStatus.SUSPENDED) {
            throw new AppError('ORGANIZER_SUSPENDED', 'Organizer sedang ditangguhkan, aktifkan kembali sebelum verifikasi', 409);
        }
        const owners = organizer.members.map((member) => member.user);
        if (owners.length === 0) {
            throw new AppError('ORGANIZER_OWNER_REQUIRED', 'Organizer belum memiliki owner', 400);
        }
        const wasVerified = organizer.status === OrganizerStatus.VERIFIED;
        const updated = await prisma.$transaction(async (tx) => {
            const managerRole = await tx.role.findUnique({
                where: { name: RoleName.EVENT_ORGANIZER },
                select: { id: true },
            });
            if (!managerRole) {
                throw new AppError('SERVER_ERROR', 'Role EVENT_ORGANIZER belum ter-seed', 500);
            }
            const promotedUserIds = owners
                .filter((owner) => owner.role.name === RoleName.CUSTOMER)
                .map((owner) => owner.id);
            if (promotedUserIds.length > 0) {
                await tx.user.updateMany({
                    where: { id: { in: promotedUserIds } },
                    data: { roleId: managerRole.id },
                });
            }
            const result = await tx.organizer.update({
                where: { id: organizerId },
                data: {
                    status: OrganizerStatus.VERIFIED,
                    verifiedAt: new Date(),
                    verifiedById: actor.id,
                },
                select: organizerDetail,
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_VERIFIED', organizerId, promotedUserIds.length > 0 ? { promotedUserIds } : {});
            return result;
        });
        if (!wasVerified) {
            for (const owner of owners) {
                await sendOrganizerStatusEmail({
                    toEmail: owner.email,
                    userName: owner.name,
                    organizerName: updated.name,
                    status: 'VERIFIED',
                });
            }
        }
        return updated;
    },
    async adminSetStatus(actor, organizerId, status, reason) {
        const organizer = await prisma.organizer.findUnique({
            where: { id: organizerId },
            select: {
                id: true,
                name: true,
                status: true,
                members: {
                    where: { memberRole: OrganizerMemberRole.OWNER },
                    select: {
                        user: { select: { name: true, email: true } },
                    },
                },
            },
        });
        if (!organizer) {
            throw new AppError('ORGANIZER_NOT_FOUND', 'Organizer tidak ditemukan', 404);
        }
        if (status === OrganizerStatus.VERIFIED) {
            return organizersService.adminVerify(actor, organizerId);
        }
        const trimmedReason = reason?.trim() || undefined;
        const updated = await prisma.$transaction(async (tx) => {
            const result = await tx.organizer.update({
                where: { id: organizerId },
                data: {
                    status,
                    ...(status === OrganizerStatus.PENDING
                        ? { verifiedAt: null, verifiedById: null }
                        : {}),
                },
                select: organizerDetail,
            });
            await auditOrganizer(tx, actor.id, 'ORGANIZER_STATUS_CHANGED', organizerId, {
                from: organizer.status,
                to: status,
                ...(trimmedReason ? { reason: trimmedReason } : {}),
            });
            return result;
        });
        if (status === OrganizerStatus.SUSPENDED && organizer.status !== OrganizerStatus.SUSPENDED) {
            const emailStatus = organizer.status === OrganizerStatus.PENDING ? 'REJECTED' : 'SUSPENDED';
            for (const member of organizer.members) {
                await sendOrganizerStatusEmail({
                    toEmail: member.user.email,
                    userName: member.user.name,
                    organizerName: updated.name,
                    status: emailStatus,
                    reason: trimmedReason,
                });
            }
        }
        return updated;
    },
    async adminReviewBankAccount(actor, organizerId, bankAccountId, status) {
        const organizer = await prisma.organizer.findUnique({
            where: { id: organizerId },
            select: { id: true },
        });
        if (!organizer) {
            throw new AppError('ORGANIZER_NOT_FOUND', 'Organizer tidak ditemukan', 404);
        }
        return prisma.$transaction(async (tx) => {
            const current = assertBankAccountExists(await tx.organizerBankAccount.findFirst({
                where: { id: bankAccountId, organizerId },
            }));
            if (status === BankAccountStatus.VERIFIED && current.isPrimary) {
                await unsetPrimaryAccount(tx, organizerId, bankAccountId);
            }
            const account = await tx.organizerBankAccount.update({
                where: { id: bankAccountId },
                data: {
                    status,
                    ...(status === BankAccountStatus.VERIFIED
                        ? { verifiedAt: new Date(), verifiedById: actor.id }
                        : { verifiedAt: null, verifiedById: null, isPrimary: false }),
                },
            });
            await auditOrganizer(tx, actor.id, 'BANK_ACCOUNT_REVIEWED', organizerId, {
                bankAccountId,
                status,
            });
            return account;
        });
    },
};
export const organizerSlugify = (value) => value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'organizer';
export const findAvailableOrganizerSlug = async (client, base) => {
    for (let suffix = 1; suffix < 100; suffix += 1) {
        const slug = suffix === 1 ? base : `${base}-${suffix}`;
        const existing = await client.organizer.findUnique({
            where: { slug },
            select: { id: true },
        });
        if (!existing)
            return slug;
    }
    throw new AppError('SLUG_CONFLICT', 'Tidak dapat membuat slug organizer', 409);
};
export const isPrismaUniqueConflict = (error) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
