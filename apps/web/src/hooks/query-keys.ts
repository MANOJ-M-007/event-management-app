import type { ListEventsQuery, MyRegistrationsQuery } from '@event-app/shared';

/** All TanStack Query cache keys in one place, so invalidation is consistent. */
export const queryKeys = {
  me: ['auth', 'me'] as const,
  events: ['events'] as const,
  eventList: (query: Partial<ListEventsQuery>) => ['events', 'list', query] as const,
  event: (id: string) => ['events', 'detail', id] as const,
  myRegistrations: ['me', 'registrations'] as const,
  myRegistrationsScope: (scope: MyRegistrationsQuery['scope']) =>
    ['me', 'registrations', scope] as const,
  organizerEvents: ['organizer', 'events'] as const,
  organizerEvent: (id: string) => ['organizer', 'events', id] as const,
  attendees: (id: string) => ['organizer', 'events', id, 'attendees'] as const,
};
