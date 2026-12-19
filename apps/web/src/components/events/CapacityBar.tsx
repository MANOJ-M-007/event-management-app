import { Group, Progress, Stack, Text } from '@mantine/core';
import type { EventSummary } from '@event-app/shared';

export function CapacityBar({ event }: { event: EventSummary }) {
  const percent = Math.round((event.registeredCount / event.capacity) * 100);
  const color = event.placesLeft === 0 ? 'orange' : percent >= 80 ? 'yellow' : 'blue';
  return (
    <Stack gap={4}>
      <Progress
        value={percent}
        color={color}
        size="sm"
        aria-label={`${event.registeredCount} of ${event.capacity} places taken`}
      />
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {event.registeredCount} / {event.capacity} registered
        </Text>
        <Text size="xs" fw={500} c={event.placesLeft === 0 ? 'orange' : undefined}>
          {event.placesLeft === 0
            ? 'No places left'
            : `${event.placesLeft} place${event.placesLeft === 1 ? '' : 's'} left`}
        </Text>
      </Group>
    </Stack>
  );
}
