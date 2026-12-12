import { ok } from '../utils/response.js';
import { refundsService } from '../services/refunds.service.js';
import { adminRefundsQuerySchema, orderRefundParamsSchema, refundIdParamsSchema, rejectRefundSchema, requestRefundSchema, } from '../modules/refunds/refunds.schemas.js';
export const refundsController = {
    async request(req, res) {
        const { orderId } = orderRefundParamsSchema.parse(req.params);
        const input = requestRefundSchema.parse(req.body);
        const refund = await refundsService.request(req.user, orderId, input);
        ok(res, refund, 'Pengajuan refund berhasil dibuat', 201);
    },
    async adminList(req, res) {
        ok(res, await refundsService.adminList(adminRefundsQuerySchema.parse(req.query)));
    },
    async adminGet(req, res) {
        const { refundId } = refundIdParamsSchema.parse(req.params);
        ok(res, await refundsService.adminGet(refundId));
    },
    async adminApprove(req, res) {
        const { refundId } = refundIdParamsSchema.parse(req.params);
        const refund = await refundsService.approve(req.user, refundId);
        ok(res, refund, 'Refund diselesaikan, komisi dan tiket dikoreksi');
    },
    async adminReject(req, res) {
        const { refundId } = refundIdParamsSchema.parse(req.params);
        const { reason } = rejectRefundSchema.parse(req.body);
        const refund = await refundsService.reject(req.user, refundId, reason);
        ok(res, refund, 'Refund ditolak');
    },
};
