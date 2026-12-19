import request from 'supertest';
import type { Role } from '@event-app/shared';
import { createApp } from '../../src/app.js';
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
