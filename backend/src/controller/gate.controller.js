import { ok } from '../utils/response.js';
import { gateService } from '../services/gate.service.js';
import { gateEventParamsSchema, scanManualSchema, scanTicketSchema } from '../modules/gate/gate.schemas.js';
export const gateController = {
    async listEvents(req, res) {
        ok(res, await gateService.listEvents(req.user));
    },
    async scan(req, res) {
        const body = scanTicketSchema.parse(req.body);
        const result = await gateService.scan(req.user, {
            eventId: body.eventId,
            payload: body.qrToken,
            lookup: { qrToken: body.qrToken },
            deviceInfo: body.deviceInfo,
        });
        ok(res, result, 'Hasil scan tiket');
    },
    async scanManual(req, res) {
        const body = scanManualSchema.parse(req.body);
        const result = await gateService.scan(req.user, {
            eventId: body.eventId,
            payload: body.ticketCode,
            lookup: { ticketCode: body.ticketCode },
            deviceInfo: body.deviceInfo,
        });
        ok(res, result, 'Hasil scan tiket manual');
    },
    async getEventStats(req, res) {
        const { eventId } = gateEventParamsSchema.parse(req.params);
        ok(res, await gateService.getEventStats(req.user, eventId));
    },
};
