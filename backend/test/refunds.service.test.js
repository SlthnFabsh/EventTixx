import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommissionStatus, LedgerEntryType, OrderStatus, RefundStatus, RoleName, TicketStatus, UserStatus, } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { refundsService } from '../src/services/refunds.service.js';
import { AppError } from '../src/utils/app-error.js';
const customer = {
    id: 'customer-id',
    roleId: 4,
    role: RoleName.CUSTOMER,
    email: 'customer@example.com',
    name: 'Customer',
    phone: null,
    status: UserStatus.ACTIVE,
    pointBalance: 0,
};
const order = {
    id: 'order-id',
    orderCode: 'ETX-TEST-1',
    userId: customer.id,
    organizerId: 'org-id',
    eventId: 'event-id',
    status: OrderStatus.PAID,
    subtotal: 100000,
    discountAmount: 0,
    totalAmount: 100000,
    commissionAmount: 5000,
    pointsUsed: 0,
    refundedAmount: 0,
};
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
test('refund request rejects an order that is not paid', async () => {
    const restoreOrder = replaceMethod(prisma.order, 'findUnique', async () => ({
        ...order,
        status: OrderStatus.PENDING,
    }));
    try {
        await assert.rejects(refundsService.request(customer, order.id, {}), (error) => error instanceof AppError && error.code === 'ORDER_NOT_REFUNDABLE');
    }
    finally {
        restoreOrder();
    }
});
test('refund request records the full order amount', async () => {
    let created;
    const fakeTransaction = {
        refund: {
            create: async (...args) => {
                created = args[0].data;
                return { id: 'refund-id', refundCode: created.refundCode };
            },
            findUnique: async () => ({ id: 'refund-id', status: RefundStatus.REQUESTED }),
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreOrder = replaceMethod(prisma.order, 'findUnique', async () => order);
    const restoreExisting = replaceMethod(prisma.refund, 'findFirst', async () => null);
    const restorePayment = replaceMethod(prisma.payment, 'findFirst', async () => ({
        id: 'payment-id',
    }));
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        const refund = await refundsService.request(customer, order.id, { reason: 'Tidak bisa hadir' });
        assert.equal(refund.id, 'refund-id');
        assert.equal(created.amount, 100000);
        assert.equal(created.paymentId, 'payment-id');
        assert.equal(created.status, RefundStatus.REQUESTED);
    }
    finally {
        restoreTransaction();
        restorePayment();
        restoreExisting();
        restoreOrder();
    }
});
test('refund request rejects a second active refund', async () => {
    const restoreOrder = replaceMethod(prisma.order, 'findUnique', async () => order);
    const restoreExisting = replaceMethod(prisma.refund, 'findFirst', async () => ({
        id: 'refund-id',
    }));
    try {
        await assert.rejects(refundsService.request(customer, order.id, {}), (error) => error instanceof AppError && error.code === 'REFUND_ALREADY_EXISTS');
    }
    finally {
        restoreExisting();
        restoreOrder();
    }
});
test('approving a refund reverses commission, cancels tickets, and completes the order', async () => {
    let ledgerEntries;
    let orderUpdate;
    let refundUpdate;
    let commissionUpdate;
    let ticketUpdate;
    const fakeTransaction = {
        refund: {
            findUnique: async () => ({
                id: 'refund-id',
                status: RefundStatus.REQUESTED,
                amount: 100000,
                paymentId: 'payment-id',
                organizerId: 'org-id',
                eventId: 'event-id',
                order,
            }),
            updateMany: async (...args) => {
                refundUpdate = args[0].data;
                return { count: 1 };
            },
        },
        order: {
            updateMany: async (...args) => {
                orderUpdate = args[0].data;
                return { count: 1 };
            },
        },
        ticket: {
            updateMany: async (...args) => {
                ticketUpdate = args[0].data;
                return { count: 2 };
            },
        },
        payment: { update: async () => ({}) },
        commissionTransaction: {
            updateMany: async (...args) => {
                commissionUpdate = args[0].data;
                return { count: 1 };
            },
        },
        financialLedgerEntry: {
            createMany: async (...args) => {
                ledgerEntries = args[0].data;
                return { count: ledgerEntries.length };
            },
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await refundsService.approve({ id: 'admin-id', role: RoleName.SUPER_ADMIN }, 'refund-id');
        assert.equal(orderUpdate.status, OrderStatus.REFUNDED);
        assert.deepEqual(orderUpdate.refundedAmount, { increment: 100000 });
        assert.equal(ticketUpdate.status, TicketStatus.CANCELLED);
        assert.equal(commissionUpdate.status, CommissionStatus.REVERSED);
        assert.deepEqual(ledgerEntries.map((entry) => [entry.entryType, entry.amount]), [
            [LedgerEntryType.REFUND, -100000],
            [LedgerEntryType.COMMISSION_REVERSAL, 5000],
        ]);
        assert.equal(refundUpdate.status, RefundStatus.COMPLETED);
        assert.equal(refundUpdate.commissionReversalAmount, 5000);
        assert.equal(refundUpdate.gatewayFeeReversalAmount, 0);
    }
    finally {
        restoreTransaction();
    }
});
test('approving a refund rejects an already completed refund', async () => {
    const fakeTransaction = {
        refund: {
            findUnique: async () => ({
                id: 'refund-id',
                status: RefundStatus.COMPLETED,
                amount: 100000,
                order,
            }),
        },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await assert.rejects(refundsService.approve({ id: 'admin-id', role: RoleName.SUPER_ADMIN }, 'refund-id'), (error) => error instanceof AppError && error.code === 'INVALID_REFUND_TRANSITION');
    }
    finally {
        restoreTransaction();
    }
});
test('rejecting a refund stores the admin note', async () => {
    let refundUpdate;
    const fakeTransaction = {
        refund: {
            findUnique: async () => ({
                id: 'refund-id',
                status: RefundStatus.REQUESTED,
                refundCode: 'RF-TEST-1',
            }),
            updateMany: async (...args) => {
                refundUpdate = args[0].data;
                return { count: 1 };
            },
        },
        auditLog: { create: async () => ({}) },
    };
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (...args) => args[0](fakeTransaction));
    try {
        await refundsService.reject({ id: 'admin-id', role: RoleName.SUPER_ADMIN }, 'refund-id', 'Di luar kebijakan refund');
        assert.equal(refundUpdate.status, RefundStatus.REJECTED);
        assert.equal(refundUpdate.notes, 'Di luar kebijakan refund');
    }
    finally {
        restoreTransaction();
    }
});
