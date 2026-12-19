import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MyRegistrationsQuery } from '@event-app/shared';
import { registrationsApi } from '../api/registrations';
import { queryKeys } from './query-keys';

export function useMyRegistrations(scope: MyRegistrationsQuery['scope']) {
  return useQuery({
    queryKey: queryKeys.myRegistrationsScope(scope),
    queryFn: async () => (await registrationsApi.listMine(scope)).registrations,
  });
}

/**
 * After registering or canceling, refetch everything that shows places left or registrations,
 * so every screen shows fresh numbers.
 */
function useInvalidateRegistrationViews() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.events }),
      client.invalidateQueries({ queryKey: queryKeys.myRegistrations }),
    ]);
}

export function useRegister() {
  const invalidate = useInvalidateRegistrationViews();
  return useMutation({
    mutationFn: (eventId: string) => registrationsApi.register(eventId),
    onSettled: invalidate,
  });
}

export function useCancelRegistration() {
  const invalidate = useInvalidateRegistrationViews();
  return useMutation({
    mutationFn: (registrationId: string) => registrationsApi.cancel(registrationId),
    onSettled: invalidate,
  });
}
