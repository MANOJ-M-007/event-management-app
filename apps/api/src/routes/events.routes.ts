import { Router } from 'express';
import * as events from '../controllers/events.controller.js';
import * as registrations from '../controllers/registrations.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { optionalAuthenticate } from '../middleware/optional-authenticate.js';
import { requireRole } from '../middleware/require-role.js';

export const eventsRouter = Router();

// Public
eventsRouter.get('/', events.list);
eventsRouter.get('/:id', optionalAuthenticate, events.detail);

// Attendees only
eventsRouter.post(
  '/:id/registrations',
  authenticate,
  requireRole('ATTENDEE'),
  registrations.register,
);
