import type { Request, Response } from 'express';
import { ok } from '../utils/response';
import { gateService } from '../services/gate.service';
import { gateEventParamsSchema, scanManualSchema, scanTicketSchema } from '../modules/gate/gate.schemas';

export const gateController = {
  async listEvents(req: Request, res: Response) {
    ok(res, await gateService.listEvents(req.user!));
  },
  async scan(req: Request, res: Response) {
    const body = scanTicketSchema.parse(req.body);
    const result = await gateService.scan(req.user!, {
      eventId: body.eventId,
      payload: body.qrToken,
      lookup: { qrToken: body.qrToken },
      deviceInfo: body.deviceInfo,
    });
    ok(res, result, 'Hasil scan tiket');
  },
  async scanManual(req: Request, res: Response) {
    const body = scanManualSchema.parse(req.body);
    const result = await gateService.scan(req.user!, {
      eventId: body.eventId,
      payload: body.ticketCode,
      lookup: { ticketCode: body.ticketCode },
      deviceInfo: body.deviceInfo,
    });
    ok(res, result, 'Hasil scan tiket manual');
  },
  async getEventStats(req: Request, res: Response) {
    const { eventId } = gateEventParamsSchema.parse(req.params);
    ok(res, await gateService.getEventStats(req.user!, eventId));
  },
};
