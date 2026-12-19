import type { MyRegistration, MyRegistrationsQuery } from '@event-app/shared';
import { api, qs } from './client';

export const registrationsApi = {
  register: (eventId: string) =>
    api<{ registration: MyRegistration }>(`/events/${eventId}/registrations`, { method: 'POST' }),
  listMine: (scope: MyRegistrationsQuery['scope']) =>
    api<{ registrations: MyRegistration[] }>(`/me/registrations${qs({ scope })}`),
  cancel: (registrationId: string) =>
    api<{ registration: MyRegistration }>(`/me/registrations/${registrationId}`, {
      method: 'DELETE',
    }),
};
