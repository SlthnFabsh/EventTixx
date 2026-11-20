import { ok } from '../utils/response.js';
import { vouchersService } from '../services/vouchers.service.js';
import { createVoucherSchema, updateVoucherSchema, validateVoucherSchema, voucherIdParamsSchema, voucherListQuerySchema, } from '../modules/vouchers/vouchers.schemas.js';
export const vouchersController = {
    async validate(req, res) {
        ok(res, await vouchersService.validate(req.user, validateVoucherSchema.parse(req.body)), 'Voucher valid');
    },
    async list(req, res) {
        const query = voucherListQuerySchema.parse(req.query);
        ok(res, await vouchersService.list(req.user, query));
    },
    async create(req, res) {
        const voucher = await vouchersService.create(req.user, createVoucherSchema.parse(req.body));
        ok(res, voucher, 'Voucher berhasil dibuat', 201);
    },
    async get(req, res) {
        const { voucherId } = voucherIdParamsSchema.parse(req.params);
        ok(res, await vouchersService.get(req.user, voucherId));
    },
    async update(req, res) {
        const { voucherId } = voucherIdParamsSchema.parse(req.params);
        const voucher = await vouchersService.update(req.user, voucherId, updateVoucherSchema.parse(req.body));
        ok(res, voucher, 'Voucher berhasil diperbarui');
    },
    async deactivate(req, res) {
        const { voucherId } = voucherIdParamsSchema.parse(req.params);
        ok(res, await vouchersService.deactivate(req.user, voucherId), 'Voucher dinonaktifkan');
    },
};
