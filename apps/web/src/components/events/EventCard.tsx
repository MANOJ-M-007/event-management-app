import { Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconCalendarEvent, IconMapPin } from '@tabler/icons-react';
import { Link } from 'react-router';
import type { EventSummary } from '@event-app/shared';
import { formatEventDate } from '../../lib/format-date';
import { CapacityBar } from './CapacityBar';
import { EventStatusBadge } from './EventStatusBadge';

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <Card
      component={Link}
      to={`/events/${event.id}`}
      withBorder
      radius="md"
      padding="lg"
      style={{ display: 'flex', flexDirection: 'column' }}
    >
      <Group justify="space-between" mb="xs">
        <EventStatusBadge event={event} />
        <Text size="xs" c="dimmed">
          by {event.organizer.name}
        </Text>
      </Group>
      <Title order={3} size="h4" mb="xs" lineClamp={2}>
        {event.title}
      </Title>
      <Stack gap={4} mb="md" style={{ flex: 1 }}>
        <Group gap={6} wrap="nowrap">
          <IconCalendarEvent size={16} aria-hidden />
          <Text size="sm">{formatEventDate(event.startsAt, event.timezone)}</Text>
        </Group>
        <Group gap={6} wrap="nowrap">
          <IconMapPin size={16} aria-hidden />
          <Text size="sm" lineClamp={1}>
            {event.venue}
          </Text>
        </Group>
      </Stack>
      <CapacityBar event={event} />
    </Card>
  );
}
