import { ok } from '../utils/response.js';
import { ordersService } from '../services/orders.service.js';
export const ordersController = {
    async create(req, res) {
        const order = await ordersService.create(req.user, req.body);
        ok(res, order, 'Order berhasil dibuat', 201);
    },
};
