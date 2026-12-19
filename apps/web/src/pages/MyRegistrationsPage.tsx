import { useState } from 'react';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconCalendarEvent, IconMapPin, IconTicketOff } from '@tabler/icons-react';
import { Link } from 'react-router';
import type { MyRegistration, MyRegistrationsQuery } from '@event-app/shared';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingRows } from '../components/feedback/LoadingState';
import { useCancelRegistration, useMyRegistrations } from '../hooks/useRegistrations';
import { errorMessage } from '../lib/error-messages';
import { formatEventDate, formatTimestamp } from '../lib/format-date';

type Scope = MyRegistrationsQuery['scope'];

export function MyRegistrationsPage() {
  const [scope, setScope] = useState<Scope>('upcoming');
  const { data, isPending, isError, error, refetch } = useMyRegistrations(scope);

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1}>My registrations</Title>
          <Text c="dimmed">Events you have signed up for.</Text>
        </div>
        <SegmentedControl
          value={scope}
          onChange={(v) => setScope(v as Scope)}
          data={[
            { label: 'Upcoming', value: 'upcoming' },
            { label: 'Past', value: 'past' },
            { label: 'All', value: 'all' },
          ]}
        />
      </Group>

      {isPending ? (
        <LoadingRows rows={3} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<IconTicketOff size={24} />}
          title={scope === 'past' ? 'No past events' : 'No registrations yet'}
          description="When you register for an event it will show up here."
          action={
            <Button component={Link} to="/" variant="light">
              Browse events
            </Button>
          }
        />
      ) : (
        <Stack gap="sm">
          {data.map((r) => (
            <RegistrationCard key={r.id} registration={r} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

function RegistrationCard({ registration: r }: { registration: MyRegistration }) {
  const cancel = useCancelRegistration();
  const [opened, modal] = useDisclosure(false);
  const isCanceled = r.status === 'CANCELED';
  const eventCanceled = r.event.status === 'CANCELED';
  const canCancel = !isCanceled && !r.event.hasStarted;

  return (
    <Card withBorder radius="md" padding="md" style={{ opacity: isCanceled ? 0.65 : 1 }}>
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
        <Stack gap={6} style={{ flex: 1, minWidth: 240 }}>
          <Group gap="xs">
            {isCanceled ? (
              <Badge color="gray" variant="outline">
                Registration canceled
              </Badge>
            ) : (
              <Badge color="green" variant="light">
                Registered
              </Badge>
            )}
            {eventCanceled && (
              <Badge color="red" variant="light">
                Event canceled
              </Badge>
            )}
          </Group>
          <Anchor
            component={Link}
            to={`/events/${r.event.id}`}
            fw={600}
            size="lg"
            td={isCanceled ? 'line-through' : undefined}
          >
            {r.event.title}
          </Anchor>
          <Group gap={6}>
            <IconCalendarEvent size={16} aria-hidden />
            <Text size="sm">
              {formatEventDate(r.event.startsAt, r.event.timezone)} ({r.event.timezone})
            </Text>
          </Group>
          <Group gap={6}>
            <IconMapPin size={16} aria-hidden />
            <Text size="sm">{r.event.venue}</Text>
          </Group>
          <Text size="xs" c="dimmed">
            Registered {formatTimestamp(r.registeredAt)}
            {r.canceledAt && ` · canceled ${formatTimestamp(r.canceledAt)}`}
          </Text>
          {eventCanceled && !isCanceled && (
            <Alert color="red" variant="light" p="xs">
              The organizer canceled this event. No action is needed.
            </Alert>
          )}
        </Stack>
        {canCancel && !eventCanceled && (
          <Button variant="light" color="red" onClick={modal.open}>
            Cancel registration
          </Button>
        )}
      </Group>

      <Modal opened={opened} onClose={modal.close} title="Cancel registration?" centered>
        <Stack>
          <Text>
            You will lose your place at <b>{r.event.title}</b>. Someone else can then take it.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={modal.close}>
              Keep my place
            </Button>
            <Button
              color="red"
              loading={cancel.isPending}
              onClick={() =>
                cancel.mutate(r.id, {
                  onSuccess: () => {
                    modal.close();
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
    </Card>
  );
}
