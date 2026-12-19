import {
  Anchor,
  Badge,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconEdit, IconUsers } from '@tabler/icons-react';
import { Link, useParams } from 'react-router';
import { EventStatusBadge } from '../components/events/EventStatusBadge';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingRows } from '../components/feedback/LoadingState';
import { useAttendees, useOrganizerEvent } from '../hooks/useOrganizer';
import { formatEventDate, formatTimestamp } from '../lib/format-date';

export function EventAttendeesPage() {
  const { id = '' } = useParams();
  const event = useOrganizerEvent(id);
  const attendees = useAttendees(id);

  if (event.isPending || attendees.isPending) return <LoadingRows rows={6} />;
  if (event.isError) return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;
  if (attendees.isError) {
    return <ErrorState error={attendees.error} onRetry={() => void attendees.refetch()} />;
  }

  const e = event.data;
  const active = attendees.data.filter((a) => a.status === 'ACTIVE');

  return (
    <Stack gap="lg">
      <Anchor component={Link} to="/organizer" size="sm">
        <Group gap={4}>
          <IconArrowLeft size={14} /> Dashboard
        </Group>
      </Anchor>

      <Group justify="space-between" align="flex-start">
        <div>
          <Group gap="xs" mb={4}>
            <EventStatusBadge event={e} />
          </Group>
          <Title order={1}>{e.title}</Title>
          <Text c="dimmed">
            {formatEventDate(e.startsAt, e.timezone)} ({e.timezone}) · {e.venue}
          </Text>
        </div>
        {e.status !== 'CANCELED' && !e.hasStarted && (
          <Button
            component={Link}
            to={`/organizer/events/${e.id}/edit`}
            variant="default"
            leftSection={<IconEdit size={16} />}
          >
            Edit event
          </Button>
        )}
      </Group>

      <SimpleGrid cols={{ base: 1, xs: 3 }}>
        <Stat label="Capacity" value={e.capacity} />
        <Stat label="Active registrations" value={e.registeredCount} />
        <Stat label="Places left" value={e.placesLeft} />
      </SimpleGrid>

      {attendees.data.length === 0 ? (
        <EmptyState
          icon={<IconUsers size={24} />}
          title="No registrations yet"
          description={
            e.status === 'DRAFT'
              ? 'This event is a draft. Publish it so attendees can register.'
              : 'Attendees will appear here as soon as they register.'
          }
        />
      ) : (
        <Paper withBorder radius="md">
          <Table.ScrollContainer minWidth={600}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Email</Table.Th>
                  <Table.Th>Registered at</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {attendees.data.map((a) => (
                  <Table.Tr
                    key={a.registrationId}
                    style={{ opacity: a.status === 'CANCELED' ? 0.6 : 1 }}
                  >
                    <Table.Td fw={500}>{a.name}</Table.Td>
                    <Table.Td>
                      <Anchor href={`mailto:${a.email}`} size="sm">
                        {a.email}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{formatTimestamp(a.registeredAt)}</Text>
                    </Table.Td>
                    <Table.Td>
                      {a.status === 'ACTIVE' ? (
                        <Badge color="green" variant="light">
                          Active
                        </Badge>
                      ) : (
                        <Badge color="gray" variant="outline">
                          Canceled{a.canceledAt ? ` ${formatTimestamp(a.canceledAt)}` : ''}
                        </Badge>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          <Text size="xs" c="dimmed" p="sm">
            {active.length} active · {attendees.data.length - active.length} canceled · times in
            your local time zone
          </Text>
        </Paper>
      )}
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
