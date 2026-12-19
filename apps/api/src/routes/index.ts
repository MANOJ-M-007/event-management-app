import type { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { eventsRouter } from './events.routes.js';
import { healthRouter } from './health.routes.js';
import { meRouter } from './me.routes.js';
import { organizerRouter } from './organizer.routes.js';

/**
 * Every router and where it is mounted. The route-protection test walks this list, so a new
 * router MUST be added here (app.ts mounts exactly these).
 */
export const routeTable: { prefix: string; router: Router }[] = [
  { prefix: '/api/health', router: healthRouter },
  { prefix: '/api/auth', router: authRouter },
  { prefix: '/api/events', router: eventsRouter },
  { prefix: '/api/organizer', router: organizerRouter },
  { prefix: '/api/me', router: meRouter },
];

/**
 * The ONLY routes allowed without `authenticate`. Anything else that answers without a login
 * makes the route-protection test fail.
 */
export const PUBLIC_ROUTES = new Set([
  'GET /api/health',
  'POST /api/auth/signup',
  'POST /api/auth/login',
  'GET /api/events',
  'GET /api/events/:id',
]);
