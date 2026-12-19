/**
 * GUARDRAIL: every API route must require a login unless it is listed in PUBLIC_ROUTES.
 *
 * It walks the real Express routers (via routeTable), calls each route WITHOUT a cookie and
 * expects 401. Adding a route and forgetting `authenticate` makes this test fail in CI.
 */
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Router } from 'express';
import { describe, expect, it } from 'vitest';
import { PUBLIC_ROUTES, routeTable } from '../src/routes/index.js';
import { app } from './helpers/factories.js';

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

function listRoutes(): { method: string; path: string }[] {
  const routes: { method: string; path: string }[] = [];
  for (const { prefix, router } of routeTable) {
    for (const layer of (router as Router & { stack: RouteLayer[] }).stack) {
      if (!layer.route) continue;
      const path = prefix + (layer.route.path === '/' ? '' : layer.route.path);
      for (const method of Object.keys(layer.route.methods)) {
        routes.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return routes;
}

const routes = listRoutes();
const privateRoutes = routes.filter((r) => !PUBLIC_ROUTES.has(`${r.method} ${r.path}`));

describe('route protection guardrail', () => {
  it('finds the registered routes', () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  it('every PUBLIC_ROUTES entry is a real route (no stale allow-list entries)', () => {
    const existing = new Set(routes.map((r) => `${r.method} ${r.path}`));
    for (const publicRoute of PUBLIC_ROUTES) {
      expect(existing, `${publicRoute} is allow-listed but does not exist`).toContain(publicRoute);
    }
  });

  it.each(privateRoutes)('$method $path returns 401 without a login', async ({ method, path }) => {
    const url = path.replace(/:[A-Za-z]+/g, randomUUID());
    const res = await request(app)[method.toLowerCase() as 'get'](url).send({});
    expect(res.status, `${method} ${path} answered without authentication`).toBe(401);
  });
});
