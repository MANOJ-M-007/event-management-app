import type { Request, Response } from 'express';
import { IdParamSchema, MyRegistrationsQuerySchema } from '@event-app/shared';
import { currentUser } from '../lib/current-user.js';
import * as registrationsService from '../services/registrations.service.js';

export async function register(req: Request, res: Response) {
  const { id: eventId } = IdParamSchema.parse(req.params);
  const registration = await registrationsService.register(eventId, currentUser(req).id);
  res.status(201).json({ registration });
}

export async function listMine(req: Request, res: Response) {
  const query = MyRegistrationsQuerySchema.parse(req.query);
  res.json({
    registrations: await registrationsService.listMyRegistrations(currentUser(req).id, query),
  });
}

export async function cancelMine(req: Request, res: Response) {
  const { id } = IdParamSchema.parse(req.params);
  res.json({
    registration: await registrationsService.cancelMyRegistration(currentUser(req).id, id),
  });
}
