import type { ReactNode } from 'react';
import { Center, Loader } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '@event-app/shared';
import { useAuth } from '../../context/auth-context';
import { EmptyState } from '../feedback/EmptyState';

/**
 * Route guard for a better experience only. The real protection is on the API: even if this
 * component were removed, the server would answer 401/403.
 */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (user === undefined) {
    return (
      <Center py="xl">
        <Loader aria-label="Checking your session" />
      </Center>
    );
  }
  if (user === null) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  if (user.role !== role) {
    return (
      <EmptyState
        icon={<IconLock size={24} />}
        title="Not available for your account"
        description={
          role === 'ORGANIZER'
            ? 'This page is for organizers. Attendee accounts can browse and register for events.'
            : 'This page is for attendees. Organizer accounts manage events from the dashboard.'
        }
      />
    );
  }
  return children;
}
