import { ErrorCode, type MyRegistration, type MyRegistrationsQuery } from '@event-app/shared';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../lib/app-error.js';
import { eventInclude, toEventSummary } from '../lib/event-mapper.js';
import { prisma } from '../lib/prisma.js';

interface LockedEvent {
  id: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELED';
  starts_at: Date;
  capacity: number;
}

const alreadyRegistered = () =>
  new AppError(409, ErrorCode.ALREADY_REGISTERED, 'You are already registered for this event');

/**
 * Registers an attendee for an event without ever exceeding capacity.
 *
 * HOW THE LAST PLACE IS PROTECTED
 * 1. Start a transaction and lock the event row with SELECT ... FOR UPDATE.
 *    Any other transaction that wants the same lock (another registration, or the organizer
 *    changing capacity) WAITS here until this one commits or rolls back.
 * 2. With the lock held, count the active registrations and compare with capacity.
 * 3. Insert the registration and commit, which releases the lock.
 *
 * Because steps 2 and 3 happen while holding the lock, two requests can never both see
 * "1 place left". The second one wakes up after the first commits, counts again, and gets
 * EVENT_FULL. Under READ COMMITTED (PostgreSQL's default), each statement sees rows committed
 * before it started, so the count after the lock includes the first request's row.
 *
 * The partial unique index (one ACTIVE registration per user per event) is a second safety net
 * for duplicates.
 */
export async function register(eventId: string, userId: string): Promise<MyRegistration> {
  try {
    const registrationId = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<LockedEvent[]>`
          SELECT id, status, starts_at, capacity
          FROM events
          WHERE id = ${eventId}::uuid
          FOR UPDATE`;
        const event = rows[0];

        // Drafts are invisible to attendees, so they look exactly like a missing event.
        if (!event || event.status === 'DRAFT') {
          throw new AppError(404, ErrorCode.EVENT_NOT_FOUND, 'Event not found');
        }
        if (event.status === 'CANCELED') {
          throw new AppError(409, ErrorCode.EVENT_NOT_OPEN, 'This event has been canceled');
        }
        if (event.starts_at <= new Date()) {
          throw new AppError(409, ErrorCode.EVENT_STARTED, 'This event has already started');
        }

        const existing = await tx.registration.findFirst({
          where: { eventId, userId, status: 'ACTIVE' },
          select: { id: true },
        });
        if (existing) throw alreadyRegistered();

        const active = await tx.registration.count({ where: { eventId, status: 'ACTIVE' } });
        if (active >= event.capacity) {
          throw new AppError(409, ErrorCode.EVENT_FULL, 'Sorry, this event is full');
        }

        const created = await tx.registration.create({
          data: { eventId, userId },
          select: { id: true },
        });
        return created.id;
      },
      // Many requests may queue on the same lock; give them time to wait their turn.
      { maxWait: 10_000, timeout: 10_000 },
    );

    return await getMyRegistration(userId, registrationId);
  } catch (err) {
    // Safety net: the partial unique index rejected a duplicate.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw alreadyRegistered();
    }
    throw err;
  }
}

/**
 * Cancels the attendee's own registration, which frees the place immediately (only ACTIVE
 * registrations are counted). Another attendee's registration is "not found" (404).
 * Canceling twice is harmless.
 */
export async function cancelMyRegistration(
  userId: string,
  registrationId: string,
): Promise<MyRegistration> {
  const registration = await prisma.registration.findFirst({
    where: { id: registrationId, userId },
    include: { event: { select: { startsAt: true } } },
  });
  if (!registration) {
    throw new AppError(404, ErrorCode.REGISTRATION_NOT_FOUND, 'Registration not found');
  }
  if (registration.status === 'ACTIVE') {
    if (registration.event.startsAt <= new Date()) {
      throw new AppError(
        409,
        ErrorCode.EVENT_STARTED,
        'A registration cannot be canceled after the event starts',
      );
    }
    // `status: 'ACTIVE'` in the filter makes this safe if two cancel requests race.
    await prisma.registration.updateMany({
      where: { id: registrationId, status: 'ACTIVE' },
      data: { status: 'CANCELED', canceledAt: new Date() },
    });
  }
  return getMyRegistration(userId, registrationId);
}

export async function listMyRegistrations(
  userId: string,
  query: MyRegistrationsQuery,
): Promise<MyRegistration[]> {
  const now = new Date();
  const eventFilter: Prisma.EventWhereInput =
    query.scope === 'upcoming'
      ? { startsAt: { gt: now } }
      : query.scope === 'past'
        ? { startsAt: { lte: now } }
        : {};

  const registrations = await prisma.registration.findMany({
    where: { userId, event: eventFilter },
    include: { event: { include: eventInclude } },
    // Active first, then soonest event first.
    orderBy: [{ status: 'asc' }, { event: { startsAt: query.scope === 'past' ? 'desc' : 'asc' } }],
  });
  return registrations.map((r) => ({
    id: r.id,
    status: r.status,
    registeredAt: r.createdAt.toISOString(),
    canceledAt: r.canceledAt?.toISOString() ?? null,
    event: toEventSummary(r.event, now),
  }));
}

async function getMyRegistration(userId: string, id: string): Promise<MyRegistration> {
  const r = await prisma.registration.findFirstOrThrow({
    where: { id, userId },
    include: { event: { include: eventInclude } },
  });
  return {
    id: r.id,
    status: r.status,
    registeredAt: r.createdAt.toISOString(),
    canceledAt: r.canceledAt?.toISOString() ?? null,
    event: toEventSummary(r.event),
  };
}
