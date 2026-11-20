import { AppError } from '../utils/app-error.js';
import { ok } from '../utils/response.js';
import { membersService } from '../services/members.service.js';
import { memberOrderParamsSchema, paginationQuerySchema } from '../modules/members/members.schemas.js';
export const membersController = {
    async listOrders(req, res) {
        const paging = paginationQuerySchema.parse(req.query);
        ok(res, await membersService.listOrders(req.user, paging));
    },
    async getOrder(req, res) {
        const { code } = memberOrderParamsSchema.parse(req.params);
        const order = await membersService.getOrder(req.user, code);
        if (!order) {
            throw new AppError('ORDER_NOT_FOUND', 'Order tidak ditemukan', 404);
        }
        ok(res, order);
    },
    async listTickets(req, res) {
        const paging = paginationQuerySchema.parse(req.query);
        ok(res, await membersService.listTickets(req.user, paging));
    },
    async getPoints(req, res) {
        const paging = paginationQuerySchema.parse(req.query);
        ok(res, await membersService.getPoints(req.user, paging));
    },
};
