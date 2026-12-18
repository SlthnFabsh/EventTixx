import { DiscountType, EventStatus, OrderStatus, PointType, Prisma, RoleName, TaxBasis, UserStatus, } from '@prisma/client';
import crypto from 'node:crypto';
import { customAlphabet, nanoid } from 'nanoid';
import { MAX_POINT_DISCOUNT_RATIO, ORDER_EXPIRY_MINUTES, POINT_EARN_RATE_BPS, } from '../config/constants.js';
import { calculateCheckoutPrice } from '../modules/orders/checkout-pricing.js';
import { financeService } from './finance.service.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/app-error.js';
const MAX_ORDER_AMOUNT = 2_147_483_647;
const generateTicketCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);
const isUniqueConflict = (error) => error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';
const createOrderCode = (now) => {
    const date = now.toISOString().slice(2, 10).replace(/-/g, '');
    return `ETX-${date}-${nanoid(6).toUpperCase()}`;
};
export const computeVoucherDiscount = (voucher, subtotal) => {
    if (voucher.discountValue < 0 ||
        (voucher.discountType === DiscountType.PERCENT &&
            voucher.discountValue > 100) ||
        (voucher.maxDiscount !== null && voucher.maxDiscount < 0)) {
        throw new AppError('INVALID_VOUCHER_CONFIGURATION', 'Konfigurasi voucher tidak valid', 500);
    }
    const rawDiscount = voucher.discountType === DiscountType.PERCENT
        ? Math.floor((subtotal * voucher.discountValue) / 100)
        : voucher.discountValue;
    const cappedDiscount = voucher.maxDiscount === null
        ? rawDiscount
        : Math.min(rawDiscount, voucher.maxDiscount);
    return Math.min(subtotal, Math.max(0, cappedDiscount));
};
const reserveCategoryStock = async (tx, eventId, categoryId, quantity, now) => {
    const updated = await tx.$executeRaw `
    UPDATE "ticket_categories"
    SET "reserved" = "reserved" + ${quantity}
    WHERE "id" = ${categoryId}
      AND "eventId" = ${eventId}
      AND "isActive" = true
      AND ("saleStartAt" IS NULL OR "saleStartAt" <= ${now})
      AND ("saleEndAt" IS NULL OR "saleEndAt" > ${now})
      AND "sold" + "reserved" + ${quantity} <= "quota"
  `;
    if (updated !== 1) {
        throw new AppError('INSUFFICIENT_STOCK', 'Tiket tidak mencukupi atau periode penjualan telah ditutup', 409);
    }
};
const createOrderTransaction = async (actor, input, orderCode, accessToken) => prisma.$transaction(async (tx) => {
    const now = new Date();
    const [event] = await tx.$queryRaw `
      SELECT "id", "status", "deletedAt", "organizerId"
      FROM "events"
      WHERE "id" = ${input.eventId}
      FOR SHARE
    `;
    if (!event ||
        event.status !== EventStatus.PUBLISHED ||
        event.deletedAt !== null) {
        throw new AppError('EVENT_NOT_AVAILABLE', 'Event tidak tersedia', 409);
    }
    if (!event.organizerId) {
        throw new AppError('EVENT_NOT_AVAILABLE', 'Event belum terhubung ke organizer', 409);
    }
    const member = actor
        ? await tx.user.findUnique({
            where: { id: actor.id },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                status: true,
                pointBalance: true,
                role: { select: { name: true } },
            },
        })
        : null;
    if (actor && !member) {
        throw new AppError('USER_NOT_FOUND', 'User tidak ditemukan', 401);
    }
    if (member?.status === UserStatus.SUSPENDED) {
        throw new AppError('ACCOUNT_SUSPENDED', 'Akun Anda telah ditangguhkan', 403);
    }
    if (!actor && input.pointsToUse > 0) {
        throw new AppError('MEMBER_FEATURE_REQUIRED', 'Poin hanya dapat digunakan oleh member', 400);
    }
    let buyerName;
    let buyerEmail;
    let buyerPhone;
    if (member) {
        buyerName = member.name;
        buyerEmail = input.buyer?.email ?? member.email;
        buyerPhone = input.buyer?.phone ?? member.phone;
    }
    else if (input.buyer && 'name' in input.buyer) {
        buyerName = input.buyer.name;
        buyerEmail = input.buyer.email;
        buyerPhone = input.buyer.phone;
    }
    else {
        throw new AppError('BUYER_DETAILS_REQUIRED', 'Nama, email, dan nomor telepon wajib diisi untuk guest', 400);
    }
    if (!buyerPhone) {
        throw new AppError('BUYER_PHONE_REQUIRED', 'Nomor telepon wajib diisi', 400);
    }
    const orderedItems = [...input.items].sort((left, right) => left.ticketCategoryId.localeCompare(right.ticketCategoryId));
    const orderItems = [];
    let subtotal = 0;
    for (const item of orderedItems) {
        const [category] = await tx.$queryRaw `
        SELECT "id", "name", "price", "maxPerOrder", "saleStartAt",
          "saleEndAt", "quota", "sold", "reserved"
        FROM "ticket_categories"
        WHERE "id" = ${item.ticketCategoryId}
          AND "eventId" = ${input.eventId}
          AND "isActive" = true
        FOR UPDATE
      `;
        if (!category) {
            throw new AppError('TICKET_CATEGORY_NOT_AVAILABLE', 'Kategori tiket tidak tersedia untuk event ini', 409);
        }
        if (item.quantity > category.maxPerOrder) {
            throw new AppError('MAX_PER_ORDER_EXCEEDED', `Maksimal ${category.maxPerOrder} tiket untuk kategori ${category.name}`, 400);
        }
        if ((category.saleStartAt && now < category.saleStartAt) ||
            (category.saleEndAt && now >= category.saleEndAt)) {
            throw new AppError('SALE_WINDOW_CLOSED', `Penjualan kategori ${category.name} belum dibuka atau sudah ditutup`, 409);
        }
        const lineSubtotal = category.price * item.quantity;
        subtotal += lineSubtotal;
        if (!Number.isSafeInteger(subtotal) || subtotal > MAX_ORDER_AMOUNT) {
            throw new AppError('ORDER_AMOUNT_TOO_LARGE', 'Total order melebihi batas yang didukung', 400);
        }
        orderItems.push({
            ticketCategoryId: category.id,
            quantity: item.quantity,
            unitPrice: category.price,
            subtotal: lineSubtotal,
        });
    }
    for (const item of orderedItems) {
        await reserveCategoryStock(tx, input.eventId, item.ticketCategoryId, item.quantity, now);
    }
    let discountAmount = 0;
    let voucher = null;
    if (input.voucherCode) {
        voucher = await tx.voucher.findUnique({
            where: { code: input.voucherCode.toUpperCase() },
            select: {
                id: true,
                memberOnly: true,
                discountType: true,
                discountValue: true,
                maxDiscount: true,
                minPurchase: true,
                quota: true,
                used: true,
                eventId: true,
                startAt: true,
                endAt: true,
                isActive: true,
            },
        });
        if (!voucher ||
            !voucher.isActive ||
            now < voucher.startAt ||
            now >= voucher.endAt ||
            (voucher.quota !== null && voucher.used >= voucher.quota) ||
            (voucher.eventId !== null && voucher.eventId !== input.eventId)) {
            throw new AppError('VOUCHER_UNAVAILABLE', 'Voucher tidak tersedia', 400);
        }
        if (voucher.memberOnly && !member) {
            throw new AppError('MEMBER_VOUCHER_REQUIRED', 'Voucher ini hanya dapat digunakan oleh member', 400);
        }
        if (subtotal < voucher.minPurchase) {
            throw new AppError('VOUCHER_MIN_PURCHASE_NOT_MET', 'Subtotal belum memenuhi minimal pembelian voucher', 400);
        }
        discountAmount = computeVoucherDiscount(voucher, subtotal);
        const updated = await tx.$executeRaw `
        UPDATE "vouchers"
        SET "used" = "used" + 1
        WHERE "id" = ${voucher.id}
          AND "isActive" = true
          AND "startAt" <= ${now}
          AND "endAt" > ${now}
          AND ("quota" IS NULL OR "used" < "quota")
      `;
        if (updated !== 1) {
            throw new AppError('VOUCHER_UNAVAILABLE', 'Kuota voucher baru saja habis', 409);
        }
    }
    const pointsToUse = input.pointsToUse;
    if (pointsToUse > 0) {
        if (!member || member.role.name !== RoleName.CUSTOMER) {
            throw new AppError('POINTS_NOT_AVAILABLE', 'Poin hanya dapat digunakan oleh member CUSTOMER', 403);
        }
        if (pointsToUse > member.pointBalance) {
            throw new AppError('INSUFFICIENT_POINTS', 'Saldo poin tidak mencukupi', 400);
        }
        const maxPoints = Math.min(Math.floor(subtotal * MAX_POINT_DISCOUNT_RATIO), Math.max(subtotal - discountAmount, 0));
        if (pointsToUse > maxPoints) {
            throw new AppError('POINT_DISCOUNT_LIMIT_EXCEEDED', 'Diskon poin maksimal 50% dari subtotal dan tidak melebihi sisa total setelah voucher', 400);
        }
        const debited = await tx.user.updateMany({
            where: { id: member.id, pointBalance: { gte: pointsToUse } },
            data: { pointBalance: { decrement: pointsToUse } },
        });
        if (debited.count !== 1) {
            throw new AppError('INSUFFICIENT_POINTS', 'Saldo poin tidak mencukupi', 400);
        }
    }
    const price = calculateCheckoutPrice({
        subtotal,
        discountAmount,
        pointsDiscountAmount: pointsToUse,
    });
    const totalAmount = price.totalAmount;
    if (totalAmount > MAX_ORDER_AMOUNT) {
        throw new AppError('ORDER_AMOUNT_TOO_LARGE', 'Total order melebihi batas yang didukung', 400);
    }
    if (totalAmount === 0) {
        throw new AppError('ZERO_TOTAL_UNSUPPORTED', 'Order tanpa pembayaran belum didukung; sesuaikan voucher atau poin', 400);
    }
    const expiresAt = new Date(now.getTime() + ORDER_EXPIRY_MINUTES * 60 * 1000);
    const order = await tx.order.create({
        data: {
            orderCode,
            accessToken,
            userId: member?.id ?? null,
            eventId: input.eventId,
            organizerId: event.organizerId,
            buyerName,
            buyerEmail,
            buyerPhone,
            subtotal,
            discountAmount,
            pointsUsed: pointsToUse,
            serviceFeeAmount: 0,
            serviceFeeRateBps: 0,
            localTaxAmount: 0,
            localTaxRateBps: 0,
            taxBasis: TaxBasis.TICKET_SUBTOTAL,
            protectionAmount: 0,
            totalAmount,
            expiresAt,
        },
        select: {
            id: true,
            orderCode: true,
            accessToken: true,
            totalAmount: true,
            expiresAt: true,
        },
    });
    const createdItems = new Map();
    for (const item of orderItems) {
        const createdItem = await tx.orderItem.create({
            data: { ...item, orderId: order.id },
        });
        createdItems.set(item.ticketCategoryId, createdItem);
    }
    if (input.attendees.length) {
        const attendeePositions = new Map();
        await tx.orderAttendee.createMany({
            data: input.attendees.map((attendee) => {
                const item = createdItems.get(attendee.ticketCategoryId);
                if (!item) {
                    throw new AppError('ORDER_ATTENDEE_CATEGORY_MISMATCH', 'Kategori pengunjung tidak sesuai dengan order', 400);
                }
                const position = attendeePositions.get(item.id) ?? 0;
                attendeePositions.set(item.id, position + 1);
                return {
                    orderId: order.id,
                    orderItemId: item.id,
                    position,
                    fullName: attendee.fullName,
                    dateOfBirth: new Date(`${attendee.dateOfBirth}T00:00:00.000Z`),
                    gender: attendee.gender,
                };
            }),
        });
    }
    if (pointsToUse > 0 && member) {
        const updatedMember = await tx.user.findUniqueOrThrow({
            where: { id: member.id },
            select: { pointBalance: true },
        });
        await tx.pointTransaction.create({
            data: {
                userId: member.id,
                orderId: order.id,
                type: PointType.REDEEM,
                points: -pointsToUse,
                balanceAfter: updatedMember.pointBalance,
                note: `Penukaran poin untuk order ${order.orderCode}`,
            },
        });
        await tx.auditLog.create({
            data: {
                actorId: member.id,
                action: 'POINTS_REDEEMED',
                entityType: 'order',
                entityId: order.id,
                metadata: {
                    orderCode: order.orderCode,
                    pointsUsed: pointsToUse,
                    balanceAfter: updatedMember.pointBalance,
                },
            },
        });
    }
    if (voucher) {
        await tx.voucherRedemption.create({
            data: {
                voucherId: voucher.id,
                orderId: order.id,
                userId: member?.id ?? null,
            },
        });
    }
    return {
        orderCode: order.orderCode,
        accessToken: order.accessToken,
        subtotal,
        discountAmount,
        pointsUsed: pointsToUse,
        serviceFeeAmount: 0,
        serviceFeeRateBps: 0,
        localTaxAmount: 0,
        localTaxRateBps: 0,
        taxBasis: TaxBasis.TICKET_SUBTOTAL,
        protectionAmount: price.protectionAmount,
        totalAmount: order.totalAmount,
        expiresAt: order.expiresAt,
    };
});
export const ordersService = {
    async quote(actor, input) {
        return quoteCheckout(actor, input);
    },
    async create(actor, input) {
        for (let attempt = 0; attempt < 5; attempt += 1) {
            try {
                const now = new Date();
                return await createOrderTransaction(actor, input, createOrderCode(now), nanoid(32));
            }
            catch (error) {
                if (!isUniqueConflict(error) || attempt === 4) {
                    if (isUniqueConflict(error)) {
                        throw new AppError('ORDER_CODE_CONFLICT', 'Tidak dapat membuat kode order unik', 409);
                    }
                    throw error;
                }
            }
        }
        throw new AppError('ORDER_CODE_CONFLICT', 'Tidak dapat membuat kode order unik', 409);
    },
};
export const releaseOrderResources = async (tx, order) => {
    for (const item of order.items) {
        const released = await tx.ticketCategory.updateMany({
            where: {
                id: item.ticketCategoryId,
                reserved: { gte: item.quantity },
            },
            data: { reserved: { decrement: item.quantity } },
        });
        if (released.count !== 1) {
            throw new AppError('RESERVATION_INCONSISTENT', `Reservasi stok untuk order ${order.orderCode} tidak konsisten`, 500);
        }
    }
    if (order.pointsUsed > 0 && order.userId) {
        const user = await tx.user.update({
            where: { id: order.userId },
            data: { pointBalance: { increment: order.pointsUsed } },
            select: { pointBalance: true },
        });
        await tx.pointTransaction.create({
            data: {
                userId: order.userId,
                orderId: order.id,
                type: PointType.REFUND,
                points: order.pointsUsed,
                balanceAfter: user.pointBalance,
                note: `Pengembalian poin untuk order ${order.orderCode}`,
            },
        });
        await tx.auditLog.create({
            data: {
                actorId: order.userId,
                action: 'POINTS_RELEASED',
                entityType: 'order',
                entityId: order.id,
                metadata: {
                    orderCode: order.orderCode,
                    pointsReleased: order.pointsUsed,
                    balanceAfter: user.pointBalance,
                },
            },
        });
    }
    if (order.voucherRedemption) {
        await tx.voucherRedemption.delete({
            where: { orderId: order.id },
        });
        const voucher = await tx.voucher.updateMany({
            where: {
                id: order.voucherRedemption.voucherId,
                used: { gt: 0 },
            },
            data: { used: { decrement: 1 } },
        });
        if (voucher.count !== 1) {
            throw new AppError('VOUCHER_USAGE_INCONSISTENT', `Pemakaian voucher untuk order ${order.orderCode} tidak konsisten`, 500);
        }
    }
};
export const completeOrderPayment = async (tx, order) => {
    for (const item of order.items) {
        const completed = await tx.ticketCategory.updateMany({
            where: {
                id: item.ticketCategoryId,
                reserved: { gte: item.quantity },
            },
            data: {
                reserved: { decrement: item.quantity },
                sold: { increment: item.quantity },
            },
        });
        if (completed.count !== 1) {
            throw new AppError('RESERVATION_INCONSISTENT', `Reservasi stok untuk order ${order.orderCode} tidak konsisten`, 500);
        }
    }
    await tx.ticket.createMany({
        data: order.items.flatMap((item) => {
            const attendees = item.attendees ?? [];
            if (attendees.length && attendees.length !== item.quantity) {
                throw new AppError('ORDER_ATTENDEE_COUNT_MISMATCH', 'Jumlah data pengunjung tidak sesuai dengan tiket order', 500);
            }
            return Array.from({ length: item.quantity }, (_, index) => {
                const attendee = attendees[index];
                return {
                    ticketCode: `ETX-${generateTicketCode()}`,
                    qrToken: crypto.randomBytes(24).toString('base64url'),
                    orderId: order.id,
                    orderItemId: item.id,
                    eventId: order.eventId,
                    ticketCategoryId: item.ticketCategoryId,
                    ...(attendee
                        ? { orderAttendeeId: attendee.id, holderName: attendee.fullName }
                        : {}),
                };
            });
        }),
    });
    await financeService.recordOrderSettlement(tx, order);
    if (!order.userId)
        return;
    const member = await tx.user.findUnique({
        where: { id: order.userId },
        select: { role: { select: { name: true } } },
    });
    if (member?.role.name !== RoleName.CUSTOMER)
        return;
    const earnedTransaction = await tx.pointTransaction.findFirst({
        where: {
            userId: order.userId,
            orderId: order.id,
            type: PointType.EARN,
        },
        select: { id: true },
    });
    if (earnedTransaction)
        return;
    const pointsEarned = Math.floor((order.subtotal * POINT_EARN_RATE_BPS) / 10000);
    if (pointsEarned === 0)
        return;
    const user = await tx.user.update({
        where: { id: order.userId },
        data: { pointBalance: { increment: pointsEarned } },
        select: { pointBalance: true },
    });
    await tx.order.update({
        where: { id: order.id },
        data: { pointsEarned },
    });
    await tx.pointTransaction.create({
        data: {
            userId: order.userId,
            orderId: order.id,
            type: PointType.EARN,
            points: pointsEarned,
            balanceAfter: user.pointBalance,
            note: `Poin dari order ${order.orderCode}`,
        },
    });
    await tx.auditLog.create({
        data: {
            actorId: order.userId,
            action: 'POINTS_EARNED',
            entityType: 'order',
            entityId: order.id,
            metadata: {
                orderCode: order.orderCode,
                pointsEarned,
                subtotal: order.subtotal,
                balanceAfter: user.pointBalance,
            },
        },
    });
};
export const expirePendingOrders = async (now = new Date()) => {
    const expiredCandidates = await prisma.order.findMany({
        where: { status: OrderStatus.PENDING, expiresAt: { lt: now } },
        select: { id: true },
        orderBy: { expiresAt: 'asc' },
        take: 100,
    });
    let expiredCount = 0;
    for (const candidate of expiredCandidates) {
        const expired = await prisma.$transaction(async (tx) => {
            const changed = await tx.order.updateMany({
                where: {
                    id: candidate.id,
                    status: OrderStatus.PENDING,
                    expiresAt: { lt: now },
                },
                data: { status: OrderStatus.EXPIRED },
            });
            if (changed.count !== 1)
                return false;
            const order = await tx.order.findUniqueOrThrow({
                where: { id: candidate.id },
                include: {
                    items: true,
                    voucherRedemption: true,
                },
            });
            await releaseOrderResources(tx, order);
            return true;
        });
        if (expired)
            expiredCount += 1;
    }
    return expiredCount;
};

export const quoteCheckout = async (actor, input) => {
    const now = new Date();
    const event = await prisma.event.findFirst({
        where: { id: input.eventId, deletedAt: null },
        select: { id: true, status: true },
    });
    if (!event || event.status !== EventStatus.PUBLISHED) {
        throw new AppError('EVENT_NOT_AVAILABLE', 'Event tidak ditemukan atau belum dipublikasikan', 404);
    }
    const categoryIds = input.items.map((item) => item.ticketCategoryId);
    const categories = await prisma.ticketCategory.findMany({
        where: { id: { in: categoryIds }, eventId: input.eventId, deletedAt: null },
        select: { id: true, price: true },
    });
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    let subtotal = 0;
    for (const item of input.items) {
        const category = categoryMap.get(item.ticketCategoryId);
        if (!category) {
            throw new AppError('TICKET_CATEGORY_NOT_FOUND', 'Kategori tiket tidak ditemukan', 404);
        }
        subtotal += category.price * item.quantity;
    }
    let discountAmount = 0;
    const voucherCode = input.voucherCode?.trim();
    if (voucherCode) {
        const voucher = await prisma.voucher.findFirst({
            where: { eventId: input.eventId, code: voucherCode.toUpperCase(), isActive: true },
            select: {
                discountType: true,
                discountValue: true,
                maxDiscountAmount: true,
                minOrderAmount: true,
                validFrom: true,
                validUntil: true,
            },
        });
        if (!voucher) {
            throw new AppError('VOUCHER_NOT_FOUND', 'Kode promo tidak ditemukan atau tidak aktif', 404);
        }
        if (voucher.validFrom > now || voucher.validUntil < now) {
            throw new AppError('VOUCHER_EXPIRED', 'Kode promo sudah kedaluwarsa atau belum berlaku', 400);
        }
        if (voucher.minOrderAmount && subtotal < voucher.minOrderAmount) {
            throw new AppError('VOUCHER_MIN_ORDER', `Minimal pembelian untuk kode promo ini Rp${voucher.minOrderAmount}`, 400);
        }
        if (voucher.discountType === 'PERCENT') {
            discountAmount = Math.floor((subtotal * voucher.discountValue) / 100);
            if (voucher.maxDiscountAmount) {
                discountAmount = Math.min(discountAmount, voucher.maxDiscountAmount);
            }
        }
        else {
            discountAmount = Math.min(voucher.discountValue, subtotal);
        }
    }
    const subtotalAfterVoucher = Math.max(subtotal - discountAmount, 0);
    let pointBalance = 0;
    let canRedeem = false;
    let cannotRedeemReason = null;
    if (!actor?.id) {
        cannotRedeemReason = 'Masuk sebagai customer untuk menukarkan poin.';
    }
    else {
        const user = await prisma.user.findUnique({
            where: { id: actor.id },
            select: { pointBalance: true, role: { select: { name: true } } },
        });
        if (!user || user.role.name !== RoleName.CUSTOMER) {
            cannotRedeemReason = 'Poin hanya dapat ditukarkan oleh akun customer.';
        }
        else {
            pointBalance = user.pointBalance;
            if (pointBalance <= 0) {
                cannotRedeemReason = 'Saldo poin Anda masih Rp0.';
            }
            else if (subtotalAfterVoucher <= 0) {
                cannotRedeemReason = 'Total setelah voucher sudah Rp0.';
            }
            else {
                canRedeem = true;
            }
        }
    }
    const maxPointsAllowed = Math.min(
        Math.floor(subtotal * MAX_POINT_DISCOUNT_RATIO),
        subtotalAfterVoucher,
        pointBalance,
    );
    const requestedPoints = Math.max(0, Math.floor(input.pointsToUse ?? 0));
    const pointsDiscountAmount = canRedeem ? Math.min(requestedPoints, maxPointsAllowed) : 0;
    const totalAmount = Math.max(subtotalAfterVoucher - pointsDiscountAmount, 0);
    const estimatedPointsEarned = actor?.id && canRedeem
        ? Math.floor((subtotal * POINT_EARN_RATE_BPS) / 10000)
        : actor?.id && pointBalance === 0 && !cannotRedeemReason?.includes('customer')
            ? Math.floor((subtotal * POINT_EARN_RATE_BPS) / 10000)
            : 0;
    return {
        subtotal,
        discountAmount,
        subtotalAfterVoucher,
        pointBalance,
        maxPointsAllowed,
        pointsDiscountAmount,
        totalAmount,
        estimatedPointsEarned,
        canRedeem,
        cannotRedeemReason,
    };
};
