/**
 * Simultaneous requests for the last places.
 *
 * Requests are fired in parallel with Promise.all. Each runs in its own database transaction on
 * its own pooled connection, so they genuinely race inside PostgreSQL. The row lock
 * (SELECT ... FOR UPDATE in registrations.service.ts) must serialize them.
 */
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db.js';
import { app, authCookie, createEvent, createUser } from './helpers/factories.js';

beforeEach(resetDb);

async function createAttendees(count: number) {
  return Promise.all(Array.from({ length: count }, () => createUser('ATTENDEE')));
}

function register(eventId: string, user: { id: string }) {
  return request(app).post(`/api/events/${eventId}/registrations`).set('Cookie', authCookie(user));
}

describe('concurrent registration', () => {
  it('20 attendees racing for 1 place: exactly 1 succeeds, 19 get EVENT_FULL', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 1 });
    const attendees = await createAttendees(20);

    const results = await Promise.all(attendees.map((a) => register(event.id, a)));

    const created = results.filter((r) => r.status === 201);
    const full = results.filter((r) => r.status === 409 && r.body.error.code === 'EVENT_FULL');
    expect(created).toHaveLength(1);
    expect(full).toHaveLength(19);
    expect(
      await prisma.registration.count({ where: { eventId: event.id, status: 'ACTIVE' } }),
    ).toBe(1);
  });

  it('30 attendees racing for 5 places: exactly 5 succeed', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 5 });
    const attendees = await createAttendees(30);

    const results = await Promise.all(attendees.map((a) => register(event.id, a)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(25);
    expect(
      await prisma.registration.count({ where: { eventId: event.id, status: 'ACTIVE' } }),
    ).toBe(5);
  });

  it('the same attendee sending 10 requests at once gets exactly 1 registration', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 50 });
    const [attendee] = await createAttendees(1);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => register(event.id, attendee!)),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.body.error?.code === 'ALREADY_REGISTERED')).toHaveLength(9);
    expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(1);
  });

  it('capacity reduction racing with registrations never leaves the event over capacity', async () => {
    const org = await createUser('ORGANIZER');
    const event = await createEvent(org.id, { capacity: 10 });
    const attendees = await createAttendees(10);

    // The organizer tries to cut capacity to 3 while 10 people register at the same time.
    const [shrink] = await Promise.all([
      request(app)
        .patch(`/api/organizer/events/${event.id}`)
        .set('Cookie', authCookie(org))
        .send({ capacity: 3 }),
      ...attendees.map((a) => register(event.id, a)),
    ]);

    const final = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const active = await prisma.registration.count({
      where: { eventId: event.id, status: 'ACTIVE' },
    });
    // Whichever order PostgreSQL chose, the invariant holds.
    expect(active).toBeLessThanOrEqual(final.capacity);
    expect([200, 409]).toContain(shrink!.status);
  });
});
