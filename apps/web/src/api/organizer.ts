import type { Attendee, CreateEventInput, EventSummary, UpdateEventInput } from '@event-app/shared';
import { api } from './client';

export const organizerApi = {
  listEvents: () => api<{ events: EventSummary[] }>('/organizer/events'),
  getEvent: (id: string) => api<{ event: EventSummary }>(`/organizer/events/${id}`),
  createEvent: (input: CreateEventInput) =>
    api<{ event: EventSummary }>('/organizer/events', { method: 'POST', body: input }),
  updateEvent: (id: string, input: UpdateEventInput) =>
    api<{ event: EventSummary }>(`/organizer/events/${id}`, { method: 'PATCH', body: input }),
  cancelEvent: (id: string) =>
    api<{ event: EventSummary }>(`/organizer/events/${id}/cancel`, { method: 'POST' }),
  attendees: (id: string) => api<{ attendees: Attendee[] }>(`/organizer/events/${id}/attendees`),
};
