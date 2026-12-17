import { removePayoutProof, resolvePayoutProofPath, savePayoutProof } from '../lib/uploads.js';
import { isValidPayoutProofImage } from '../middlewares/upload.js';
import { ok } from '../utils/response.js';
import { financeService } from '../services/finance.service.js';
import { adminPayoutsQuerySchema, financeSummaryQuerySchema, markPayoutPaidSchema, payoutIdParamsSchema, rejectPayoutSchema, requestPayoutSchema, } from '../modules/finance/finance.schemas.js';
import { AppError } from '../utils/app-error.js';

const sendPayoutProof = (filename, res, next) => {
    const filePath = resolvePayoutProofPath(filename);
    if (!filePath) {
        next(new AppError('PAYOUT_PROOF_NOT_FOUND', 'Bukti transfer tidak ditemukan', 404));
        return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(filePath, { dotfiles: 'deny', cacheControl: false }, (error) => {
        if (!error) {
            return;
        }
        if (error.code === 'ENOENT') {
            next(new AppError('PAYOUT_PROOF_NOT_FOUND', 'Bukti transfer tidak ditemukan', 404));
            return;
        }
        next(error);
    });
};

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
        if (!req.file) {
            throw new AppError('PAYOUT_PROOF_REQUIRED', 'Foto bukti transfer wajib diunggah sebelum pencairan ditandai lunas', 400);
        }
        if (!isValidPayoutProofImage(req.file)) {
            throw new AppError('INVALID_PAYOUT_PROOF', 'Isi file bukan gambar JPG, PNG, atau WebP yang valid', 400);
        }
        const transferProofFilename = await savePayoutProof(req.file);
        try {
            const payout = await financeService.markPayoutPaid(req.user, payoutId, {
                ...input,
                transferProofFilename,
            });
            ok(res, payout, 'Pencairan ditandai lunas');
        }
        catch (error) {
            await removePayoutProof(transferProofFilename);
            throw error;
        }
    },
    async adminPayoutProof(req, res, next) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        const filename = await financeService.getAdminPayoutProof(payoutId);
        sendPayoutProof(filename, res, next);
    },
    async organizerPayoutProof(req, res, next) {
        const { payoutId } = payoutIdParamsSchema.parse(req.params);
        const filename = await financeService.getOrganizerPayoutProof(req.user, payoutId);
        sendPayoutProof(filename, res, next);
    },
};
