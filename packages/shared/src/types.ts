import type { EventStatus } from './schemas/event.js';
import type { RegistrationStatus } from './schemas/registration.js';

/** Response shapes. Dates are ISO-8601 strings in UTC; `timezone` says how to display them. */

export interface EventSummary {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  venue: string;
  capacity: number;
  status: EventStatus;
  organizer: { id: string; name: string };
  registeredCount: number;
  placesLeft: number;
  hasStarted: boolean;
  /** Published, not started and not full. */
  isRegistrationOpen: boolean;
}

export interface EventDetail extends EventSummary {
  /** The signed-in attendee's active registration for this event, if any. */
  myRegistration: { id: string; status: RegistrationStatus } | null;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Attendee {
  registrationId: string;
  name: string;
  email: string;
  registeredAt: string;
  status: RegistrationStatus;
  canceledAt: string | null;
}

export interface MyRegistration {
  id: string;
  status: RegistrationStatus;
  registeredAt: string;
  canceledAt: string | null;
  event: EventSummary;
}
