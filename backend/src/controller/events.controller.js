import { ok } from '../utils/response.js';
import { AppError } from '../utils/app-error.js';
import { eventsService } from '../services/events.service.js';
import { adminEventsQuerySchema, assignStaffSchema, createCategorySchema, createEventSchema, eventCategoryParamsSchema, eventIdParamsSchema, eventStaffParamsSchema, rejectEventSchema, updateCategorySchema, updateEventSchema, } from '../modules/events/events.schemas.js';
export const eventsController = {
    async list(req, res) {
        ok(res, await eventsService.list(req.user));
    },
    async listOrders(req, res) {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
        ok(res, await eventsService.listOrders(req.user, {
            page,
            limit,
            eventId: typeof req.query.eventId === 'string' ? req.query.eventId : undefined,
            status: typeof req.query.status === 'string' ? req.query.status : undefined,
            q: typeof req.query.q === 'string' ? req.query.q : undefined,
        }));
    },
    async listAttendees(req, res) {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
        ok(res, await eventsService.listAttendees(req.user, {
            page,
            limit,
            eventId: typeof req.query.eventId === 'string' ? req.query.eventId : undefined,
            q: typeof req.query.q === 'string' ? req.query.q : undefined,
        }));
    },
    async listGateOfficers(req, res) {
        ok(res, await eventsService.listGateOfficers());
    },
    async uploadPoster(req, res) {
        if (!req.file) {
            throw new AppError('POSTER_REQUIRED', 'Pilih file poster terlebih dahulu', 400);
        }
        ok(res, { url: `/uploads/events/${req.file.filename}` }, 'Poster berhasil diunggah', 201);
    },
    async create(req, res) {
        const event = await eventsService.create(req.user, createEventSchema.parse(req.body));
        ok(res, event, 'Event berhasil dibuat', 201);
    },
    async listCategories(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        ok(res, await eventsService.listCategories(req.user, eventId));
    },
    async createCategory(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const category = await eventsService.createCategory(req.user, eventId, createCategorySchema.parse(req.body));
        ok(res, category, 'Kategori tiket berhasil dibuat', 201);
    },
    async updateCategory(req, res) {
        const { eventId, categoryId } = eventCategoryParamsSchema.parse(req.params);
        const category = await eventsService.updateCategory(req.user, eventId, categoryId, updateCategorySchema.parse(req.body));
        ok(res, category, 'Kategori tiket berhasil diperbarui');
    },
    async deactivateCategory(req, res) {
        const { eventId, categoryId } = eventCategoryParamsSchema.parse(req.params);
        await eventsService.deactivateCategory(req.user, eventId, categoryId);
        ok(res, null, 'Kategori tiket dinonaktifkan');
    },
    async assignGateOfficer(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const { userId } = assignStaffSchema.parse(req.body);
        const assignment = await eventsService.assignGateOfficer(req.user, eventId, userId);
        ok(res, assignment, 'Gate officer berhasil ditugaskan', 201);
    },
    async unassignGateOfficer(req, res) {
        const { eventId, userId } = eventStaffParamsSchema.parse(req.params);
        await eventsService.unassignGateOfficer(req.user, eventId, userId);
        ok(res, null, 'Penugasan gate officer dihapus');
    },
    async get(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        ok(res, await eventsService.get(req.user, eventId));
    },
    async update(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const event = await eventsService.update(req.user, eventId, updateEventSchema.parse(req.body));
        ok(res, event, 'Event berhasil diperbarui');
    },
    async remove(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        await eventsService.remove(req.user, eventId);
        ok(res, null, 'Event berhasil dihapus');
    },
    async submit(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const event = await eventsService.submit(req.user, eventId);
        ok(res, event, 'Event berhasil diajukan untuk review admin');
    },
    async adminList(req, res) {
        ok(res, await eventsService.adminList(adminEventsQuerySchema.parse(req.query)));
    },
    async approve(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const event = await eventsService.approve(req.user, eventId);
        ok(res, event, 'Event berhasil disetujui dan diterbitkan');
    },
    async reject(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const { reviewNote } = rejectEventSchema.parse(req.body);
        const event = await eventsService.reject(req.user, eventId, reviewNote);
        ok(res, event, 'Event ditolak dengan catatan');
    },
    async deactivate(req, res) {
        const { eventId } = eventIdParamsSchema.parse(req.params);
        const event = await eventsService.deactivate(req.user, eventId);
        ok(res, event, 'Event berhasil dinonaktifkan');
    },
};
