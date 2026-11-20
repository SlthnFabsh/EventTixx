import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { catalogService } from '../services/catalog.service';
import {
  publicEventParamsSchema,
  publicEventsQuerySchema,
} from '../modules/events/catalog.schemas';

export const catalogController = {
  async list(req: Request, res: Response) {
    const query = publicEventsQuerySchema.parse(req.query);
    const result = await catalogService.list(query);
    ok(res, result);
  },

  async getBySlug(req: Request, res: Response) {
    const { slug } = publicEventParamsSchema.parse(req.params);
    const event = await catalogService.getBySlug(slug);
    ok(res, event);
  },
};
