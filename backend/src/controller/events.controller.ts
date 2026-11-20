import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { eventsService } from '../services/events.service';
import {
  assignStaffSchema,
  createCategorySchema,
  createEventSchema,
  eventCategoryParamsSchema,
  eventIdParamsSchema,
  eventStaffParamsSchema,
  updateCategorySchema,
  updateEventSchema,
} from '../modules/events/events.schemas';

export const eventsController = {
  async list(req: Request, res: Response) {
    ok(res, await eventsService.list(req.user!));
  },
  async create(req: Request, res: Response) {
    const event = await eventsService.create(
      req.user!,
      createEventSchema.parse(req.body),
    );
    ok(res, event, 'Event berhasil dibuat', 201);
  },
  async listCategories(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    ok(res, await eventsService.listCategories(req.user!, eventId));
  },
  async createCategory(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    const category = await eventsService.createCategory(
      req.user!,
      eventId,
      createCategorySchema.parse(req.body),
    );
    ok(res, category, 'Kategori tiket berhasil dibuat', 201);
  },
  async updateCategory(req: Request, res: Response) {
    const { eventId, categoryId } =
      eventCategoryParamsSchema.parse(req.params);
    const category = await eventsService.updateCategory(
      req.user!,
      eventId,
      categoryId,
      updateCategorySchema.parse(req.body),
    );
    ok(res, category, 'Kategori tiket berhasil diperbarui');
  },
  async deactivateCategory(req: Request, res: Response) {
    const { eventId, categoryId } =
      eventCategoryParamsSchema.parse(req.params);
    await eventsService.deactivateCategory(req.user!, eventId, categoryId);
    ok(res, null, 'Kategori tiket dinonaktifkan');
  },
  async assignGateOfficer(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    const { userId } = assignStaffSchema.parse(req.body);
    const assignment = await eventsService.assignGateOfficer(
      req.user!,
      eventId,
      userId,
    );
    ok(res, assignment, 'Gate officer berhasil ditugaskan', 201);
  },
  async unassignGateOfficer(req: Request, res: Response) {
    const { eventId, userId } =
      eventStaffParamsSchema.parse(req.params);
    await eventsService.unassignGateOfficer(req.user!, eventId, userId);
    ok(res, null, 'Penugasan gate officer dihapus');
  },
  async get(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    ok(res, await eventsService.get(req.user!, eventId));
  },
  async update(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    const event = await eventsService.update(
      req.user!,
      eventId,
      updateEventSchema.parse(req.body),
    );
    ok(res, event, 'Event berhasil diperbarui');
  },
  async remove(req: Request, res: Response) {
    const { eventId } = eventIdParamsSchema.parse(req.params);
    await eventsService.remove(req.user!, eventId);
    ok(res, null, 'Event berhasil dihapus');
  },
};
