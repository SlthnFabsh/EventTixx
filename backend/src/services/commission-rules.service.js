import { CommissionScope } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';

const ruleSelect = {
    id: true,
    name: true,
    scope: true,
    rateBps: true,
    effectiveFrom: true,
    effectiveTo: true,
    isActive: true,
    createdAt: true,
    organizer: { select: { id: true, name: true } },
    event: { select: { id: true, title: true } },
};

const auditRule = (rule) => ({
    name: rule.name,
    scope: rule.scope,
    rateBps: rule.rateBps,
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo,
    isActive: rule.isActive,
});

export const commissionRulesService = {
    list() {
        return prisma.commissionRule.findMany({
            orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }],
            select: ruleSelect,
        });
    },

    async create(actorId, input) {
        return prisma.$transaction(async (tx) => {
            if (input.scope === CommissionScope.ORGANIZER) {
                const organizer = await tx.organizer.findUnique({
                    where: { id: input.organizerId },
                    select: { id: true },
                });
                if (!organizer) {
                    throw new AppError('ORGANIZER_NOT_FOUND', 'Organizer tidak ditemukan', 404);
                }
            }
            if (input.scope === CommissionScope.EVENT) {
                const event = await tx.event.findUnique({
                    where: { id: input.eventId },
                    select: { id: true },
                });
                if (!event) {
                    throw new AppError('EVENT_NOT_FOUND', 'Event tidak ditemukan', 404);
                }
            }
            const active = input.isActive ?? true;
            if (active) {
                await tx.commissionRule.updateMany({
                    where: {
                        scope: input.scope,
                        isActive: true,
                        organizerId: input.scope === CommissionScope.ORGANIZER ? input.organizerId : null,
                        eventId: input.scope === CommissionScope.EVENT ? input.eventId : null,
                    },
                    data: { isActive: false },
                });
            }
            const created = await tx.commissionRule.create({
                data: {
                    name: input.name,
                    scope: input.scope,
                    rateBps: input.rateBps,
                    effectiveFrom: input.effectiveFrom,
                    effectiveTo: input.effectiveTo ?? null,
                    isActive: active,
                    organizerId: input.scope === CommissionScope.ORGANIZER ? input.organizerId : null,
                    eventId: input.scope === CommissionScope.EVENT ? input.eventId : null,
                    createdById: actorId,
                },
                select: ruleSelect,
            });
            await tx.auditLog.create({
                data: {
                    actorId,
                    action: 'COMMISSION_RULE_CREATED',
                    entity: 'commission_rule',
                    entityId: created.id,
                    metadata: auditRule({ ...created, ...input }),
                },
            });
            return created;
        });
    },

    async update(actorId, ruleId, input) {
        return prisma.$transaction(async (tx) => {
            const current = await tx.commissionRule.findUnique({
                where: { id: ruleId },
                select: { ...ruleSelect, organizerId: true, eventId: true },
            });
            if (!current) {
                throw new AppError('COMMISSION_RULE_NOT_FOUND', 'Aturan komisi tidak ditemukan', 404);
            }
            const nextFrom = input.effectiveFrom ?? current.effectiveFrom;
            const nextTo = input.effectiveTo !== undefined ? input.effectiveTo : current.effectiveTo;
            if (nextTo && nextTo <= nextFrom) {
                throw new AppError('INVALID_COMMISSION_RULE_RANGE', 'Waktu akhir harus setelah waktu mulai berlaku', 400);
            }
            const nextActive = input.isActive ?? current.isActive;
            if (nextActive && !current.isActive) {
                await tx.commissionRule.updateMany({
                    where: {
                        id: { not: ruleId },
                        scope: current.scope,
                        isActive: true,
                        organizerId: current.organizerId,
                        eventId: current.eventId,
                    },
                    data: { isActive: false },
                });
            }
            const updated = await tx.commissionRule.update({
                where: { id: ruleId },
                data: {
                    ...(input.name !== undefined ? { name: input.name } : {}),
                    ...(input.rateBps !== undefined ? { rateBps: input.rateBps } : {}),
                    ...(input.effectiveFrom !== undefined ? { effectiveFrom: input.effectiveFrom } : {}),
                    ...(input.effectiveTo !== undefined ? { effectiveTo: input.effectiveTo } : {}),
                    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
                },
                select: ruleSelect,
            });
            await tx.auditLog.create({
                data: {
                    actorId,
                    action: 'COMMISSION_RULE_UPDATED',
                    entity: 'commission_rule',
                    entityId: ruleId,
                    metadata: { before: auditRule(current), after: auditRule(updated) },
                },
            });
            return updated;
        });
    },
};
