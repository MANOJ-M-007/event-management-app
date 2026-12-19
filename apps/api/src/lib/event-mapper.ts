import type { EventSummary } from '@event-app/shared';
import type { Event, User } from '../generated/prisma/client.js';

export type EventWithCounts = Event & {
  organizer: Pick<User, 'id' | 'name'>;
  _count: { registrations: number };
};

/**
 * Prisma include that loads the organizer and the number of ACTIVE registrations in the same
 * query (canceled registrations do not take a place).
 */
export const eventInclude = {
  organizer: { select: { id: true, name: true } },
  _count: { select: { registrations: { where: { status: 'ACTIVE' as const } } } },
};

export function toEventSummary(event: EventWithCounts, now = new Date()): EventSummary {
  const registeredCount = event._count.registrations;
  const placesLeft = Math.max(event.capacity - registeredCount, 0);
  const hasStarted = event.startsAt <= now;
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt?.toISOString() ?? null,
    timezone: event.timezone,
    venue: event.venue,
    capacity: event.capacity,
    status: event.status,
    organizer: event.organizer,
    registeredCount,
    placesLeft,
    hasStarted,
    isRegistrationOpen: event.status === 'PUBLISHED' && !hasStarted && placesLeft > 0,
  };
}
