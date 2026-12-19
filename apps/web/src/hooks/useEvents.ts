import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ListEventsQuery } from '@event-app/shared';
import { eventsApi } from '../api/events';
import { queryKeys } from './query-keys';

export function useEvents(query: Partial<ListEventsQuery>) {
  return useQuery({
    queryKey: queryKeys.eventList(query),
    queryFn: () => eventsApi.list(query),
    // Keep showing the current page while the next one loads (no flicker on pagination/search).
    placeholderData: keepPreviousData,
  });
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: queryKeys.event(id),
    queryFn: async () => (await eventsApi.get(id)).event,
  });
}
