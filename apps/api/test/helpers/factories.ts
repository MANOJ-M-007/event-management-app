import request from 'supertest';
import type { Role } from '@event-app/shared';
import { createApp } from '../../src/app.js';
import { AUTH_COOKIE, signToken } from '../../src/lib/jwt.js';
import { hashPassword } from '../../src/lib/password.js';
import { prisma } from './db.js';

export const app = createApp();
export const TEST_PASSWORD = 'Password123!';

let counter = 0;

export async function createUser(role: Role, overrides: { name?: string; email?: string } = {}) {
  counter += 1;
  return prisma.user.create({
    data: {
      name: overrides.name ?? `${role.toLowerCase()} ${counter}`,
      email: overrides.email ?? `${role.toLowerCase()}${counter}@test.local`,
      role,
      passwordHash: await hashPassword(TEST_PASSWORD),
    },
  });
}

/** A supertest agent that keeps cookies, logged in as the given user. */
export async function loginAs(user: { email: string }) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ email: user.email, password: TEST_PASSWORD });
  if (res.status !== 200) throw new Error(`Login failed for ${user.email}: ${res.status}`);
  return agent;
}

/** Cookie header for a user, without going through the login endpoint (fast for bulk tests). */
export function authCookie(user: { id: string }): string {
  return `${AUTH_COOKIE}=${signToken(user.id)}`;
}

type EventOverrides = Partial<{
  title: string;
  capacity: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELED';
  startsAt: Date;
  timezone: string;
}>;

const DAY = 24 * 60 * 60 * 1000;

/** Inserts an event directly (bypassing API validation), e.g. to create past events. */
export function createEvent(organizerId: string, overrides: EventOverrides = {}) {
  return prisma.event.create({
    data: {
      organizerId,
      title: overrides.title ?? 'Test event',
      description: 'A test event',
      startsAt: overrides.startsAt ?? new Date(Date.now() + 7 * DAY),
      timezone: overrides.timezone ?? 'Asia/Kolkata',
      venue: 'Test venue',
      capacity: overrides.capacity ?? 10,
      status: overrides.status ?? 'PUBLISHED',
    },
  });
}

export function daysFromNow(days: number) {
  return new Date(Date.now() + days * DAY);
}

/** "YYYY-MM-DDTHH:mm" N days from now, for API inputs. */
export function localInput(days: number, time = '18:30') {
  return `${daysFromNow(days).toISOString().slice(0, 10)}T${time}`;
}
