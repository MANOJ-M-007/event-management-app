import { Router } from 'express';
import * as organizer from '../controllers/organizer.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/require-role.js';

export const organizerRouter = Router();

// Every route in this router: signed in AND organizer. Ownership is checked in the service.
organizerRouter.use(authenticate, requireRole('ORGANIZER'));

organizerRouter.get('/events', organizer.listMine);
organizerRouter.post('/events', organizer.create);
organizerRouter.get('/events/:id', organizer.getOne);
organizerRouter.patch('/events/:id', organizer.update);
organizerRouter.post('/events/:id/cancel', organizer.cancel);
organizerRouter.get('/events/:id/attendees', organizer.attendees);
