import { OrganizerMemberRole, OrganizerStatus, RoleName, } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/app-error.js';
export const isSuperAdmin = (actor) => actor?.role === RoleName.SUPER_ADMIN;
export const getManagedOrganizerIds = async (actor, client = prisma) => {
    if (isSuperAdmin(actor))
        return null;
    const memberships = await client.organizerMember.findMany({
        where: {
            userId: actor.id,
            memberRole: {
                in: [OrganizerMemberRole.OWNER, OrganizerMemberRole.MANAGER],
            },
            organizer: { status: OrganizerStatus.VERIFIED },
        },
        select: { organizerId: true },
    });
    return memberships.map((membership) => membership.organizerId);
};
export const managedEventWhere = async (actor, client = prisma) => {
    const organizerIds = await getManagedOrganizerIds(actor, client);
    if (organizerIds === null)
        return {};
    return { organizerId: { in: organizerIds } };
};
export const resolveOrganizerId = async (actor, client = prisma) => {
    if (isSuperAdmin(actor)) {
        const organizer = await client.organizer.findFirst({
            where: { status: OrganizerStatus.VERIFIED },
            orderBy: { createdAt: 'asc' },
            select: { id: true },
        });
        if (!organizer) {
            throw new AppError('ORGANIZER_REQUIRED', 'Belum ada organizer terverifikasi', 400);
        }
        return organizer.id;
    }
    const membership = await client.organizerMember.findFirst({
        where: {
            userId: actor.id,
            memberRole: {
                in: [OrganizerMemberRole.OWNER, OrganizerMemberRole.MANAGER],
            },
            organizer: { status: OrganizerStatus.VERIFIED },
        },
        orderBy: { createdAt: 'asc' },
        select: { organizerId: true },
    });
    if (!membership) {
        throw new AppError('ORGANIZER_REQUIRED', 'Akun belum terhubung ke organizer terverifikasi', 400);
    }
    return membership.organizerId;
};
export const requireOrganizerMembership = async (actor, roles = [
    OrganizerMemberRole.OWNER,
    OrganizerMemberRole.MANAGER,
    OrganizerMemberRole.FINANCE,
], client = prisma) => {
    const membership = await client.organizerMember.findFirst({
        where: {
            userId: actor.id,
            memberRole: { in: roles },
        },
        orderBy: { createdAt: 'asc' },
    });
    if (!membership) {
        throw new AppError('ORGANIZER_FORBIDDEN', 'Akun belum terhubung ke organizer', 403);
    }
    return membership;
};
export const requireOrganizerRole = async (actor, organizerId, roles, client = prisma) => {
    const membership = await client.organizerMember.findFirst({
        where: {
            organizerId,
            userId: actor.id,
            memberRole: { in: roles },
        },
    });
    if (!membership) {
        throw new AppError('ORGANIZER_FORBIDDEN', 'Anda tidak memiliki akses ke organizer ini', 403);
    }
    return membership;
};
