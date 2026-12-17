import { ok } from '../utils/response.js';
import { financeService } from '../services/finance.service.js';
import { adminPayoutsQuerySchema, financeSummaryQuerySchema, markPayoutPaidSchema, payoutIdParamsSchema, rejectPayoutSchema, requestPayoutSchema, } from '../modules/finance/finance.schemas.js';
export const financeController = {
    async summary(req, res) {
        ok(res, await financeService.getOrganizerSummary(req.user, financeSummaryQuerySchema.parse(req.query)));
    },
    async listPayouts(req, res) {
        ok(res, await financeService.listOrganizerPayouts(req.user));
    },
    async requestPayout(req, res) {
        const payout = await financeService.requestPayout(req.user, requestPayoutSchema.parse(req.body));
        ok(res, payout, 'Pengajuan pencairan berhasil dibuat', 201);
    },
    async adminListPayouts(req, res) {
        ok(res, await financeService.adminListPayouts(adminPayoutsQuerySchema.parse(req.query)));
    },
    async adminPayoutSummary(_req, res) {
        ok(res, await financeService.getAdminPayoutSummary());
    },
    async adminGetPayout(req, res) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        ok(res, await financeService.adminGetPayout(payoutId));
    },
    async adminApprovePayout(req, res) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        const payout = await financeService.approvePayout(req.user, payoutId);
        ok(res, payout, 'Pencairan disetujui');
    },
    async adminRejectPayout(req, res) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        const { reason } = rejectPayoutSchema.parse(req.body);
        const payout = await financeService.rejectPayout(req.user, payoutId, reason);
        ok(res, payout, 'Pencairan ditolak');
    },
    async adminMarkPayoutPaid(req, res) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        const input = markPayoutPaidSchema.parse(req.body);
        const payout = await financeService.markPayoutPaid(req.user, payoutId, input);
        ok(res, payout, 'Pencairan ditandai lunas');
    },
};
