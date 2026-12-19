import type { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { healthRouter } from './health.routes.js';

/**
 * Every router and where it is mounted. The route-protection test walks this list, so a new
 * router MUST be added here (app.ts mounts exactly these).
 */
export const routeTable: { prefix: string; router: Router }[] = [
  { prefix: '/api/health', router: healthRouter },
  { prefix: '/api/auth', router: authRouter },
];

/**
 * The ONLY routes allowed without `authenticate`. Anything else that answers without a login
 * makes the route-protection test fail.
 */
export const PUBLIC_ROUTES = new Set([
  'GET /api/health',
  'POST /api/auth/signup',
  'POST /api/auth/login',
]);
