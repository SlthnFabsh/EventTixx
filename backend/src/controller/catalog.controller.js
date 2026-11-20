import { ok } from '../utils/response.js';
import { catalogService } from '../services/catalog.service.js';
import { publicEventParamsSchema, publicEventsQuerySchema, } from '../modules/events/catalog.schemas.js';
export const catalogController = {
    async list(req, res) {
        const query = publicEventsQuerySchema.parse(req.query);
        const result = await catalogService.list(query);
        ok(res, result);
    },
    async getBySlug(req, res) {
        const { slug } = publicEventParamsSchema.parse(req.params);
        const event = await catalogService.getBySlug(slug);
        ok(res, event);
    },
};
