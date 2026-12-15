import { ok } from '../utils/response.js';
import { organizersService } from '../services/organizers.service.js';
import { addMemberSchema, adminOrganizersQuerySchema, applyOrganizerSchema, bankAccountParamsSchema, createBankAccountSchema, organizerBankAccountParamsSchema, organizerIdParamsSchema, organizerMemberParamsSchema, reviewBankAccountSchema, reviewOrganizerSchema, updateBankAccountSchema, updateMemberRoleSchema, updateOrganizerSchema, } from '../modules/organizers/organizers.schemas.js';
export const organizersController = {
    async apply(req, res) {
        const input = applyOrganizerSchema.parse(req.body);
        const result = await organizersService.apply(req.user, input);
        ok(res, result, 'Pengajuan organizer berhasil dikirim, menunggu verifikasi admin', 201);
    },
    async getMine(req, res) {
        ok(res, await organizersService.getMine(req.user));
    },
    async updateMine(req, res) {
        const organizer = await organizersService.updateMine(req.user, updateOrganizerSchema.parse(req.body));
        ok(res, organizer, 'Profil organizer berhasil diperbarui');
    },
    async listBankAccounts(req, res) {
        ok(res, await organizersService.listBankAccounts(req.user));
    },
    async createBankAccount(req, res) {
        const account = await organizersService.createBankAccount(req.user, createBankAccountSchema.parse(req.body));
        ok(res, account, 'Rekening berhasil ditambahkan, menunggu verifikasi admin', 201);
    },
    async updateBankAccount(req, res) {
        const { bankAccountId } = bankAccountParamsSchema.parse(req.params);
        const account = await organizersService.updateBankAccount(req.user, bankAccountId, updateBankAccountSchema.parse(req.body));
        ok(res, account, 'Rekening berhasil diperbarui');
    },
    async removeBankAccount(req, res) {
        const { bankAccountId } = bankAccountParamsSchema.parse(req.params);
        await organizersService.removeBankAccount(req.user, bankAccountId);
        ok(res, null, 'Rekening berhasil dihapus');
    },
    async listMembers(req, res) {
        ok(res, await organizersService.listMembers(req.user));
    },
    async addMember(req, res) {
        const input = addMemberSchema.parse(req.body);
        const member = await organizersService.addMember(req.user, input);
        ok(res, member, 'Anggota organizer berhasil ditambahkan', 201);
    },
    async updateMemberRole(req, res) {
        const { userId } = organizerMemberParamsSchema.parse(req.params);
        const { memberRole } = updateMemberRoleSchema.parse(req.body);
        const member = await organizersService.updateMemberRole(req.user, userId, memberRole);
        ok(res, member, 'Peran anggota berhasil diperbarui');
    },
    async removeMember(req, res) {
        const { userId } = organizerMemberParamsSchema.parse(req.params);
        await organizersService.removeMember(req.user, userId);
        ok(res, null, 'Anggota organizer berhasil dikeluarkan');
    },
    async adminList(req, res) {
        ok(res, await organizersService.adminList(adminOrganizersQuerySchema.parse(req.query)));
    },
    async adminGet(req, res) {
        const { organizerId } = organizerIdParamsSchema.parse(req.params);
        ok(res, await organizersService.adminGet(organizerId));
    },
    async adminReview(req, res) {
        const { organizerId } = organizerIdParamsSchema.parse(req.params);
        const { status, reason } = reviewOrganizerSchema.parse(req.body);
        const organizer = await organizersService.adminSetStatus(req.user, organizerId, status, reason);
        ok(res, organizer, 'Status organizer berhasil diperbarui');
    },
    async adminReviewBankAccount(req, res) {
        const { organizerId, bankAccountId } = organizerBankAccountParamsSchema.parse(req.params);
        const { status } = reviewBankAccountSchema.parse(req.body);
        const account = await organizersService.adminReviewBankAccount(req.user, organizerId, bankAccountId, status);
        ok(res, account, 'Status rekening berhasil diperbarui');
    },
};
