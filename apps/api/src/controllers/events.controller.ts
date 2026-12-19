import type { Request, Response } from 'express';
import { IdParamSchema, ListEventsQuerySchema } from '@event-app/shared';
import * as eventsService from '../services/events.service.js';

export async function list(req: Request, res: Response) {
  const query = ListEventsQuerySchema.parse(req.query);
  res.json(await eventsService.listPublicEvents(query));
}

export async function detail(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  // Only attendees can have registrations, so only they get `myRegistration`.
  const viewerId = req.user?.role === 'ATTENDEE' ? req.user.id : undefined;
  res.json({ event: await eventsService.getPublicEvent(id, viewerId) });
}
