import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Grid,
  Group,
  Modal,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconCircleCheck,
  IconInfoCircle,
  IconMapPin,
  IconUser,
} from '@tabler/icons-react';
import { Link, useLocation, useParams } from 'react-router';
import type { EventDetail } from '@event-app/shared';
import { ApiError } from '../api/client';
import { CapacityBar } from '../components/events/CapacityBar';
import { EventStatusBadge } from '../components/events/EventStatusBadge';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingRows } from '../components/feedback/LoadingState';
import { useAuth } from '../context/auth-context';
import { useEvent } from '../hooks/useEvents';
import { useCancelRegistration, useRegister } from '../hooks/useRegistrations';
import { errorMessage } from '../lib/error-messages';
import { formatEndTime, formatEventDate, formatViewerTime, formatZone } from '../lib/format-date';

export function EventDetailPage() {
  const { id = '' } = useParams();
  const { data: event, isPending, isError, error, refetch } = useEvent(id);

  if (isPending) return <LoadingRows rows={6} />;
  if (isError) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      return (
        <EmptyState
          icon={<IconInfoCircle size={24} />}
          title="Event not found"
          description="This event does not exist, or it is not published."
          action={
            <Button component={Link} to="/" variant="light">
              Browse events
            </Button>
          }
        />
      );
    }
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const viewerTime = formatViewerTime(event.startsAt, event.timezone);
  const endTime = formatEndTime(event.endsAt, event.timezone);

  return (
    <Stack gap="lg">
      <Anchor component={Link} to="/" size="sm">
        <Group gap={4}>
          <IconArrowLeft size={14} /> All events
        </Group>
      </Anchor>

      <Grid gap="xl">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="md">
            <Group gap="xs">
              <EventStatusBadge event={event} />
            </Group>
            <Title order={1}>{event.title}</Title>
            {event.status === 'CANCELED' && (
              <Alert color="red" variant="light" icon={<IconInfoCircle size={18} />}>
                This event has been canceled by the organizer.
              </Alert>
            )}
            <Text style={{ whiteSpace: 'pre-wrap' }}>{event.description}</Text>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card withBorder radius="md" padding="lg">
            <Stack gap="md">
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <IconCalendarEvent size={20} aria-hidden />
                <div>
                  <Text fw={500}>
                    {formatEventDate(event.startsAt, event.timezone)}
                    {endTime && ` – ${endTime}`}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {formatZone(event.startsAt, event.timezone)}
                  </Text>
                  {viewerTime && (
                    <Text size="sm" c="dimmed">
                      {viewerTime}
                    </Text>
                  )}
                </div>
              </Group>
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <IconMapPin size={20} aria-hidden />
                <Text>{event.venue}</Text>
              </Group>
              <Group gap="sm" wrap="nowrap">
                <IconUser size={20} aria-hidden />
                <Text>Organized by {event.organizer.name}</Text>
              </Group>
              <CapacityBar event={event} />
              <RegistrationPanel event={event} />
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

/** The call to action, which depends on who is looking and the event's state. */
function RegistrationPanel({ event }: { event: EventDetail }) {
  const { user } = useAuth();
  const location = useLocation();
  const register = useRegister();
  const cancel = useCancelRegistration();
  const [confirmOpen, confirm] = useDisclosure(false);

  if (user === null) {
    return (
      <Button
        component={Link}
        to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
        fullWidth
        disabled={!event.isRegistrationOpen}
      >
        {event.isRegistrationOpen ? 'Log in to register' : closedReason(event)}
      </Button>
    );
  }
  if (user?.role === 'ORGANIZER') {
    return (
      <Text size="sm" c="dimmed" ta="center">
        You are signed in as an organizer. Attendee accounts can register.
      </Text>
    );
  }

  if (event.myRegistration) {
    const canCancel = !event.hasStarted;
    return (
      <Stack gap="xs">
        <Badge
          size="lg"
          color="green"
          variant="light"
          leftSection={<IconCircleCheck size={16} />}
          fullWidth
        >
          You’re registered
        </Badge>
        {canCancel && (
          <Button variant="subtle" color="red" onClick={confirm.open}>
            Cancel my registration
          </Button>
        )}
        <Modal opened={confirmOpen} onClose={confirm.close} title="Cancel registration?" centered>
          <Stack>
            <Text>Your place will be released and someone else can take it.</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={confirm.close}>
                Keep my place
              </Button>
              <Button
                color="red"
                loading={cancel.isPending}
                onClick={() =>
                  cancel.mutate(event.myRegistration!.id, {
                    onSuccess: () => {
                      confirm.close();
                      notifications.show({ color: 'green', message: 'Registration canceled.' });
                    },
                    onError: (err) =>
                      notifications.show({
                        color: 'red',
                        title: 'Could not cancel',
                        message: errorMessage(err),
                      }),
                  })
                }
              >
                Cancel registration
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Stack>
    );
  }

  return (
    <Button
      fullWidth
      size="md"
      disabled={!event.isRegistrationOpen}
      loading={register.isPending}
      onClick={() =>
        register.mutate(event.id, {
          onSuccess: () =>
            notifications.show({
              color: 'green',
              title: 'You’re registered',
              message: `See you at ${event.title}.`,
            }),
          onError: (err) =>
            notifications.show({
              color: 'red',
              title: 'Registration failed',
              message: errorMessage(err),
            }),
        })
      }
    >
      {event.isRegistrationOpen ? 'Register' : closedReason(event)}
    </Button>
  );
}

function closedReason(event: EventDetail): string {
  if (event.status === 'CANCELED') return 'Event canceled';
  if (event.hasStarted) return 'Event has started';
  if (event.placesLeft === 0) return 'Event full';
  return 'Registration closed';
}
