import type { Request, Response } from 'express';
import { CreateEventSchema, IdParamSchema, UpdateEventSchema } from '@event-app/shared';
import { currentUser } from '../lib/current-user.js';
import * as eventsService from '../services/events.service.js';

export async function listMine(req: Request, res: Response) {
  res.json({ events: await eventsService.listOrganizerEvents(currentUser(req).id) });
}

export async function create(req: Request, res: Response) {
  const input = CreateEventSchema.parse(req.body);
  const event = await eventsService.createEvent(currentUser(req).id, input);
  res.status(201).json({ event });
}

export async function getOne(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  res.json({ event: await eventsService.getOrganizerEvent(currentUser(req).id, id) });
}

export async function update(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  const input = UpdateEventSchema.parse(req.body);
  res.json({ event: await eventsService.updateEvent(currentUser(req).id, id, input) });
}

export async function cancel(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  res.json({ event: await eventsService.cancelEvent(currentUser(req).id, id) });
}

export async function attendees(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  res.json({ attendees: await eventsService.listAttendees(currentUser(req).id, id) });
}
