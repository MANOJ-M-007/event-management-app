/**
 * Rules enforced by PostgreSQL itself (hand-written SQL in the init migration). These hold even
 * if application code has a bug, so they are tested directly against the database.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma, resetDb } from './helpers/db.js';
import { createUser } from './helpers/factories.js';

beforeEach(resetDb);

async function createEvent(organizerId: string, capacity = 10) {
  return prisma.event.create({
    data: {
      organizerId,
      title: 'Test event',
      description: 'desc',
      startsAt: new Date('2030-01-01T13:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      venue: 'Somewhere',
      capacity,
      status: 'PUBLISHED',
    },
  });
}

describe('database-level rules', () => {
  it('rejects capacity of 0 (CHECK constraint)', async () => {
    const organizer = await createUser('ORGANIZER');
    await expect(createEvent(organizer.id, 0)).rejects.toThrow();
  });

  it('allows only one ACTIVE registration per attendee per event (partial unique index)', async () => {
    const organizer = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(organizer.id);

    await prisma.registration.create({ data: { eventId: event.id, userId: attendee.id } });
    await expect(
      prisma.registration.create({ data: { eventId: event.id, userId: attendee.id } }),
    ).rejects.toThrow();
  });

  it('still allows re-registering after a canceled registration', async () => {
    const organizer = await createUser('ORGANIZER');
    const attendee = await createUser('ATTENDEE');
    const event = await createEvent(organizer.id);

    await prisma.registration.create({
      data: { eventId: event.id, userId: attendee.id, status: 'CANCELED', canceledAt: new Date() },
    });
    await expect(
      prisma.registration.create({ data: { eventId: event.id, userId: attendee.id } }),
    ).resolves.toBeDefined();
  });

  it('stores and reads back times in UTC regardless of the server time zone (regression)', async () => {
    const organizer = await createUser('ORGANIZER');
    const event = await createEvent(organizer.id);

    const [row] = await prisma.$queryRaw<{ utc: string }[]>`
      SELECT to_char(starts_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI') AS utc
      FROM events WHERE id = ${event.id}::uuid`;
    expect(row?.utc).toBe('2030-01-01T13:00');

    const readBack = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(readBack.startsAt.toISOString()).toBe('2030-01-01T13:00:00.000Z');
  });
});
