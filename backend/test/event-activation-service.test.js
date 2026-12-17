import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ActivationPaymentStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { eventActivationService } from '../src/services/event-activation.service.js';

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

test('activation webhook applies a paid invoice once when Midtrans retries', async () => {
    const invoice = {
        id: 'activation-payment-id',
        eventId: 'event-id',
        organizerId: 'organizer-id',
        providerOrderId: 'EA-activation-payment-id',
        grossAmount: 75000,
        gateActivationFee: 65000,
        additionalGateFee: 10000,
        kind: 'INITIAL',
    };
    const notification = {
        order_id: invoice.providerOrderId,
        gross_amount: '75000',
        transaction_status: 'settlement',
        status_code: '200',
        transaction_id: 'midtrans-transaction-id',
        payment_type: 'bank_transfer',
    };
    const webhooks = new Map();
    let activationUpdates = 0;
    let activationData;
    let paymentStatus;
    const restoreInvoice = replaceMethod(prisma.eventActivationPayment, 'findUnique', async () => invoice);
    const restoreTransaction = replaceMethod(prisma, '$transaction', async (callback) => callback({
        $queryRaw: async () => [{ id: invoice.id }],
        webhookEvent: {
            findUnique: async ({ where }) => webhooks.get(where.dedupeKey) ?? null,
            create: async ({ data }) => {
                const webhook = { id: `webhook-${webhooks.size}`, ...data };
                webhooks.set(data.dedupeKey, webhook);
                return webhook;
            },
            update: async () => ({}),
        },
        eventActivationPayment: {
            findUniqueOrThrow: async () => ({ ...invoice, status: paymentStatus ?? ActivationPaymentStatus.PENDING }),
            update: async ({ data }) => {
                paymentStatus = data.status;
                return {};
            },
        },
        eventActivation: {
            upsert: async ({ create, update }) => {
                activationUpdates += 1;
                activationData = { create, update };
                return { paidAmount: update.paidAmount.increment };
            },
        },
        auditLog: { create: async () => ({}) },
    }));

    try {
        const first = await eventActivationService.handleVerifiedWebhook(notification);
        const retry = await eventActivationService.handleVerifiedWebhook(notification);

        assert.equal(first.status, ActivationPaymentStatus.PAID);
        assert.equal(first.duplicate, false);
        assert.equal(retry.status, ActivationPaymentStatus.PAID);
        assert.equal(retry.duplicate, true);
        assert.equal(activationUpdates, 1);
        assert.equal(activationData.create.gatePaidAmount, 75000);
        assert.deepEqual(activationData.update.gatePaidAmount, { set: 75000 });
        assert.equal(paymentStatus, ActivationPaymentStatus.PAID);
    }
    finally {
        restoreTransaction();
        restoreInvoice();
    }
});
