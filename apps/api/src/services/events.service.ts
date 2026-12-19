import {
  ErrorCode,
  type Attendee,
  type CreateEventInput,
  type EventDetail,
  type EventSummary,
  type ListEventsQuery,
  type Paginated,
  type UpdateEventInput,
} from '@event-app/shared';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../lib/app-error.js';
import { eventInclude, toEventSummary } from '../lib/event-mapper.js';
import { prisma } from '../lib/prisma.js';
import { localToUtc } from '../lib/time.js';

const eventNotFound = () => new AppError(404, ErrorCode.EVENT_NOT_FOUND, 'Event not found');

// ------------------------------------------------------------------------------------------
// Public
// ------------------------------------------------------------------------------------------

/** Published events that have not started yet, soonest first. */
export async function listPublicEvents(query: ListEventsQuery): Promise<Paginated<EventSummary>> {
  const now = new Date();
  const where: Prisma.EventWhereInput = {
    status: 'PUBLISHED',
    startsAt: { gt: now },
    ...(query.q ? { title: { contains: query.q, mode: 'insensitive' } } : {}),
  };
  const [total, events] = await prisma.$transaction([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      include: eventInclude,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    items: events.map((e) => toEventSummary(e, now)),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(Math.ceil(total / query.pageSize), 1),
  };
}

/**
 * Event detail for the public page. Drafts are private, so they return 404 exactly like a missing
 * event. Canceled and past events are still shown (with registration closed), so people who saw
 * the link get a clear answer instead of an error.
 */
export async function getPublicEvent(id: string, viewerId?: string): Promise<EventDetail> {
  const event = await prisma.event.findFirst({
    where: { id, status: { in: ['PUBLISHED', 'CANCELED'] } },
    include: eventInclude,
  });
  if (!event) throw eventNotFound();

  const myRegistration = viewerId
    ? await prisma.registration.findFirst({
        where: { eventId: id, userId: viewerId, status: 'ACTIVE' },
        select: { id: true, status: true },
      })
    : null;

  return { ...toEventSummary(event), myRegistration };
}

// ------------------------------------------------------------------------------------------
// Organizer. Every query filters by BOTH the event id and organizerId: another organizer's event
// is simply "not found" (404), which also avoids revealing that it exists.
// ------------------------------------------------------------------------------------------

export async function listOrganizerEvents(organizerId: string): Promise<EventSummary[]> {
  const events = await prisma.event.findMany({
    where: { organizerId },
    include: eventInclude,
    orderBy: { startsAt: 'asc' },
  });
  const now = new Date();
  return events.map((e) => toEventSummary(e, now));
}

export async function getOrganizerEvent(organizerId: string, id: string): Promise<EventSummary> {
  const event = await prisma.event.findFirst({ where: { id, organizerId }, include: eventInclude });
  if (!event) throw eventNotFound();
  return toEventSummary(event);
}

function assertInFuture(date: Date, field: string) {
  if (date <= new Date()) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Please check the highlighted fields', {
      [field]: 'The event must start in the future',
    });
  }
}

export async function createEvent(
  organizerId: string,
  input: CreateEventInput,
): Promise<EventSummary> {
  const startsAt = localToUtc(input.startsAtLocal, input.timezone, 'startsAtLocal');
  const endsAt = input.endsAtLocal
    ? localToUtc(input.endsAtLocal, input.timezone, 'endsAtLocal')
    : null;
  assertInFuture(startsAt, 'startsAtLocal');

  const event = await prisma.event.create({
    data: {
      organizerId,
      title: input.title,
      description: input.description,
      startsAt,
      endsAt,
      timezone: input.timezone,
      venue: input.venue,
      capacity: input.capacity,
      status: input.status,
    },
    include: eventInclude,
  });
  return toEventSummary(event);
}

interface LockedEvent {
  id: string;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELED';
  starts_at: Date;
}

/**
 * Locks the organizer's event row for the rest of the transaction (SELECT ... FOR UPDATE).
 * Registration takes the same lock, so a capacity change and a registration can never interleave:
 * one waits for the other to commit.
 */
async function lockOwnedEvent(tx: Prisma.TransactionClient, organizerId: string, id: string) {
  const rows = await tx.$queryRaw<LockedEvent[]>`
    SELECT id, status, starts_at
    FROM events
    WHERE id = ${id}::uuid AND organizer_id = ${organizerId}::uuid
    FOR UPDATE`;
  const event = rows[0];
  if (!event) throw eventNotFound();
  return event;
}

function countActive(tx: Prisma.TransactionClient, eventId: string) {
  return tx.registration.count({ where: { eventId, status: 'ACTIVE' } });
}

export async function updateEvent(
  organizerId: string,
  id: string,
  input: UpdateEventInput,
): Promise<EventSummary> {
  return prisma.$transaction(async (tx) => {
    const current = await lockOwnedEvent(tx, organizerId, id);

    if (current.status === 'CANCELED') {
      throw new AppError(409, ErrorCode.INVALID_STATUS_CHANGE, 'A canceled event cannot be edited');
    }
    if (current.starts_at <= new Date()) {
      throw new AppError(409, ErrorCode.EVENT_STARTED, 'An event cannot be edited after it starts');
    }

    const data: Prisma.EventUpdateInput = {
      title: input.title,
      description: input.description,
      venue: input.venue,
      capacity: input.capacity,
      status: input.status,
    };

    if (input.startsAtLocal !== undefined && input.timezone !== undefined) {
      data.timezone = input.timezone;
      data.startsAt = localToUtc(input.startsAtLocal, input.timezone, 'startsAtLocal');
      data.endsAt = input.endsAtLocal
        ? localToUtc(input.endsAtLocal, input.timezone, 'endsAtLocal')
        : null;
      assertInFuture(data.startsAt, 'startsAtLocal');
    }

    const needsCount =
      input.capacity !== undefined || (input.status === 'DRAFT' && current.status !== 'DRAFT');
    if (needsCount) {
      // Counted AFTER taking the lock, so no registration can sneak in between check and update.
      const active = await countActive(tx, id);
      if (input.capacity !== undefined && input.capacity < active) {
        throw new AppError(
          409,
          ErrorCode.CAPACITY_BELOW_REGISTRATIONS,
          `Capacity cannot be lower than the ${active} active registrations`,
          { capacity: `Must be at least ${active}` },
        );
      }
      if (input.status === 'DRAFT' && active > 0) {
        throw new AppError(
          409,
          ErrorCode.INVALID_STATUS_CHANGE,
          'An event with registrations cannot go back to draft. Cancel it instead.',
        );
      }
    }

    const event = await tx.event.update({ where: { id }, data, include: eventInclude });
    return toEventSummary(event);
  });
}

/** Canceling is final. Registrations are kept (attendees see "Event canceled"). Idempotent. */
export async function cancelEvent(organizerId: string, id: string): Promise<EventSummary> {
  return prisma.$transaction(async (tx) => {
    const current = await lockOwnedEvent(tx, organizerId, id);
    if (current.status !== 'CANCELED') {
      if (current.starts_at <= new Date()) {
        throw new AppError(
          409,
          ErrorCode.EVENT_STARTED,
          'An event cannot be canceled after it starts',
        );
      }
      await tx.event.update({ where: { id }, data: { status: 'CANCELED' } });
    }
    const event = await tx.event.findUniqueOrThrow({ where: { id }, include: eventInclude });
    return toEventSummary(event);
  });
}

export async function listAttendees(organizerId: string, id: string): Promise<Attendee[]> {
  // Ownership check first: another organizer gets 404, never the list.
  const owned = await prisma.event.findFirst({ where: { id, organizerId }, select: { id: true } });
  if (!owned) throw eventNotFound();

  const registrations = await prisma.registration.findMany({
    where: { eventId: id },
    include: { user: { select: { name: true, email: true } } },
    // Active first, then by registration time.
    orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
  });
  return registrations.map((r) => ({
    registrationId: r.id,
    name: r.user.name,
    email: r.user.email,
    registeredAt: r.createdAt.toISOString(),
    status: r.status,
    canceledAt: r.canceledAt?.toISOString() ?? null,
  }));
}
