import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateEventInput, UpdateEventInput } from '@event-app/shared';
import { organizerApi } from '../api/organizer';
import { queryKeys } from './query-keys';

export function useOrganizerEvents() {
  return useQuery({
    queryKey: queryKeys.organizerEvents,
    queryFn: async () => (await organizerApi.listEvents()).events,
  });
}

export function useOrganizerEvent(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.organizerEvent(id ?? ''),
    queryFn: async () => (await organizerApi.getEvent(id!)).event,
    enabled: Boolean(id),
  });
}

export function useAttendees(id: string) {
  return useQuery({
    queryKey: queryKeys.attendees(id),
    queryFn: async () => (await organizerApi.attendees(id)).attendees,
  });
}

/** Any organizer change can affect the dashboard and the public listing. */
function useInvalidateEventViews() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.organizerEvents }),
      client.invalidateQueries({ queryKey: queryKeys.events }),
    ]);
}

export function useCreateEvent() {
  const invalidate = useInvalidateEventViews();
  return useMutation({
    mutationFn: (input: CreateEventInput) => organizerApi.createEvent(input),
    onSuccess: invalidate,
  });
}

export function useUpdateEvent(id: string) {
  const invalidate = useInvalidateEventViews();
  return useMutation({
    mutationFn: (input: UpdateEventInput) => organizerApi.updateEvent(id, input),
    onSuccess: invalidate,
  });
}

export function useCancelEvent() {
  const invalidate = useInvalidateEventViews();
  return useMutation({
    mutationFn: (id: string) => organizerApi.cancelEvent(id),
    onSuccess: invalidate,
  });
}
