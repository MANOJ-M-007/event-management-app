import { useState } from 'react';
import {
  ActionIcon,
  Anchor,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCalendarPlus, IconDots, IconEdit, IconUsers, IconX } from '@tabler/icons-react';
import { Link } from 'react-router';
import type { EventSummary } from '@event-app/shared';
import { EventStatusBadge } from '../components/events/EventStatusBadge';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingRows } from '../components/feedback/LoadingState';
import { useCancelEvent, useOrganizerEvents } from '../hooks/useOrganizer';
import { errorMessage } from '../lib/error-messages';
import { formatEventDate } from '../lib/format-date';

export function OrganizerDashboardPage() {
  const { data: events, isPending, isError, error, refetch } = useOrganizerEvents();
  const [toCancel, setToCancel] = useState<EventSummary | null>(null);
  const cancelEvent = useCancelEvent();

  const header = (
    <Group justify="space-between" align="flex-end">
      <div>
        <Title order={1}>Your events</Title>
        <Text c="dimmed">Manage events and see who is coming.</Text>
      </div>
      <Button
        component={Link}
        to="/organizer/events/new"
        leftSection={<IconCalendarPlus size={18} />}
      >
        New event
      </Button>
    </Group>
  );

  if (isPending)
    return (
      <Stack gap="lg">
        {header}
        <LoadingRows rows={5} />
      </Stack>
    );
  if (isError)
    return (
      <Stack gap="lg">
        {header}
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Stack>
    );

  if (events.length === 0) {
    return (
      <Stack gap="lg">
        {header}
        <EmptyState
          icon={<IconCalendarPlus size={24} />}
          title="Create your first event"
          description="Start as a draft, then publish it when you are ready for registrations."
          action={
            <Button component={Link} to="/organizer/events/new">
              New event
            </Button>
          }
        />
      </Stack>
    );
  }

  const published = events.filter((e) => e.status === 'PUBLISHED' && !e.hasStarted).length;
  const totalRegistrations = events.reduce((sum, e) => sum + e.registeredCount, 0);

  return (
    <Stack gap="lg">
      {header}
      <SimpleGrid cols={{ base: 1, xs: 3 }}>
        <Stat label="Events" value={events.length} />
        <Stat label="Open for registration" value={published} />
        <Stat label="Active registrations" value={totalRegistrations} />
      </SimpleGrid>

      <Paper withBorder radius="md">
        <Table.ScrollContainer minWidth={760}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Event</Table.Th>
                <Table.Th>Starts</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th ta="right">Capacity</Table.Th>
                <Table.Th ta="right">Registered</Table.Th>
                <Table.Th ta="right">Places left</Table.Th>
                <Table.Th aria-label="Actions" />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {events.map((e) => {
                const editable = e.status !== 'CANCELED' && !e.hasStarted;
                return (
                  <Table.Tr key={e.id}>
                    <Table.Td>
                      <Anchor component={Link} to={`/organizer/events/${e.id}/attendees`} fw={500}>
                        {e.title}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{formatEventDate(e.startsAt, e.timezone)}</Text>
                      <Text size="xs" c="dimmed">
                        {e.timezone}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <EventStatusBadge event={e} />
                    </Table.Td>
                    <Table.Td ta="right">{e.capacity}</Table.Td>
                    <Table.Td ta="right">{e.registeredCount}</Table.Td>
                    <Table.Td ta="right">{e.status === 'CANCELED' ? '—' : e.placesLeft}</Table.Td>
                    <Table.Td>
                      <Menu position="bottom-end">
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={`Actions for ${e.title}`}
                          >
                            <IconDots size={18} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            component={Link}
                            to={`/organizer/events/${e.id}/attendees`}
                            leftSection={<IconUsers size={16} />}
                          >
                            Attendees
                          </Menu.Item>
                          <Menu.Item
                            component={Link}
                            to={`/organizer/events/${e.id}/edit`}
                            leftSection={<IconEdit size={16} />}
                            disabled={!editable}
                          >
                            Edit
                          </Menu.Item>
                          <Menu.Item
                            color="red"
                            leftSection={<IconX size={16} />}
                            disabled={!editable}
                            onClick={() => setToCancel(e)}
                          >
                            Cancel event
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>

      <Modal
        opened={toCancel !== null}
        onClose={() => setToCancel(null)}
        title="Cancel this event?"
        centered
      >
        <Stack>
          <Text>
            <b>{toCancel?.title}</b> will be marked as canceled and closed for registration. This
            cannot be undone. {toCancel?.registeredCount ?? 0} registered attendee(s) will see it as
            canceled.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToCancel(null)}>
              Keep event
            </Button>
            <Button
              color="red"
              loading={cancelEvent.isPending}
              onClick={() =>
                toCancel &&
                cancelEvent.mutate(toCancel.id, {
                  onSuccess: () => {
                    notifications.show({
                      color: 'green',
                      message: `“${toCancel.title}” was canceled.`,
                    });
                    setToCancel(null);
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
              Cancel event
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Paper withBorder radius="md" p="md">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fw={700} size="xl">
        {value}
      </Text>
    </Paper>
  );
}
