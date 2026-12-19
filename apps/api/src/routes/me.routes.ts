import { Router } from 'express';
import * as registrations from '../controllers/registrations.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/require-role.js';

export const meRouter = Router();

// Every route in this router: signed in AND attendee. Ownership is checked in the service.
meRouter.use(authenticate, requireRole('ATTENDEE'));

meRouter.get('/registrations', registrations.listMine);
meRouter.delete('/registrations/:id', registrations.cancelMine);
