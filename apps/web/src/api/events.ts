import type { EventDetail, EventSummary, ListEventsQuery, Paginated } from '@event-app/shared';
import { api, qs } from './client';

export const eventsApi = {
  list: (query: Partial<ListEventsQuery>) => api<Paginated<EventSummary>>(`/events${qs(query)}`),
  get: (id: string) => api<{ event: EventDetail }>(`/events/${id}`),
};
