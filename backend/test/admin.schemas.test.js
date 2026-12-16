import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminOrdersQuerySchema, adminPaymentsQuerySchema, adminReportsQuerySchema, auditLogsQuerySchema, createCommissionRuleSchema, createPermissionSchema, updateCommissionRuleSchema, updatePermissionSchema, updateRoleSchema, } from '../src/modules/admin/admin.schemas.js';
import { updateCheckoutPricingSchema } from '../src/modules/admin/checkout-pricing.schemas.js';
test('admin order filters parse pagination and reject reversed date ranges', () => {
    const parsed = adminOrdersQuerySchema.parse({
        page: '2',
        limit: '50',
        status: 'PAID',
        from: '2026-11-01',
        to: '2026-11-30',
    });
    assert.equal(parsed.page, 2);
    assert.equal(parsed.limit, 50);
    assert.equal(parsed.status, 'PAID');
    assert.throws(() => adminOrdersQuerySchema.parse({
        from: '2026-11-30',
        to: '2026-11-01',
    }));
    assert.throws(() => adminOrdersQuerySchema.parse({ page: '1', limit: '101' }));
});
test('admin audit date range and permission mutations are validated', () => {
    assert.throws(() => auditLogsQuerySchema.parse({
        from: '2026-11-30',
        to: '2026-11-01',
    }));
    assert.equal(createPermissionSchema.parse({
        code: 'report.export',
        description: 'Export report',
    }).code, 'report.export');
    assert.throws(() => createPermissionSchema.parse({ code: 'Bad Code' }));
    assert.throws(() => updatePermissionSchema.parse({}));
    assert.throws(() => updateRoleSchema.parse({ permissionCodes: ['user.manage', 'user.manage'] }));
});

test('checkout pricing settings accept supported rates and reject out-of-range values', () => {
    assert.deepEqual(updateCheckoutPricingSchema.parse({
        serviceFeeRateBps: 250,
        localTaxRateBps: 1_000,
        protectionEnabled: false,
        protectionAmount: 10_000,
    }), {
        serviceFeeRateBps: 250,
        localTaxRateBps: 1_000,
        protectionEnabled: false,
        protectionAmount: 10_000,
    });
    assert.throws(() => updateCheckoutPricingSchema.parse({ localTaxRateBps: 10_001 }));
});

test('admin payments and reports parse filters and reject reversed ranges', () => {
    const payments = adminPaymentsQuerySchema.parse({
        page: '3',
        limit: '20',
        status: 'SETTLEMENT',
        q: 'ORDER-1',
        from: '2026-12-01',
        to: '2026-12-15',
    });
    assert.equal(payments.page, 3);
    assert.equal(payments.status, 'SETTLEMENT');
    assert.throws(() => adminPaymentsQuerySchema.parse({
        from: '2026-12-15',
        to: '2026-12-01',
    }));
    const reports = adminReportsQuerySchema.parse({
        eventId: '00000000-0000-4000-8000-000000000001',
        from: '2026-12-01',
        to: '2026-12-15',
    });
    assert.equal(reports.eventId, '00000000-0000-4000-8000-000000000001');
    assert.throws(() => adminReportsQuerySchema.parse({
        from: '2026-12-15',
        to: '2026-12-01',
    }));
});

test('commission rules validate scoped targets and effective ranges', () => {
    const globalRule = createCommissionRuleSchema.parse({
        name: 'Komisi global 5%',
        scope: 'GLOBAL',
        rateBps: 500,
        effectiveFrom: '2026-12-01',
    });
    assert.equal(globalRule.rateBps, 500);
    assert.throws(() => createCommissionRuleSchema.parse({
        name: 'Komisi organizer',
        scope: 'ORGANIZER',
        rateBps: 400,
        effectiveFrom: '2026-12-01',
    }));
    assert.throws(() => createCommissionRuleSchema.parse({
        name: 'Komisi event',
        scope: 'EVENT',
        rateBps: 400,
        effectiveFrom: '2026-12-01',
        eventId: '00000000-0000-4000-8000-000000000001',
        effectiveTo: '2026-11-30',
    }));
    assert.deepEqual(updateCommissionRuleSchema.parse({ rateBps: 750 }), { rateBps: 750 });
    assert.throws(() => updateCommissionRuleSchema.parse({}));
});
