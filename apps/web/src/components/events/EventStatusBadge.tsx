import { Badge } from '@mantine/core';
import type { EventSummary } from '@event-app/shared';

/** One badge that explains why an event is or isn't open. */
export function EventStatusBadge({ event }: { event: EventSummary }) {
  if (event.status === 'DRAFT')
    return (
      <Badge color="gray" variant="light">
        Draft
      </Badge>
    );
  if (event.status === 'CANCELED')
    return (
      <Badge color="red" variant="light">
        Canceled
      </Badge>
    );
  if (event.hasStarted)
    return (
      <Badge color="gray" variant="outline">
        Started
      </Badge>
    );
  if (event.placesLeft === 0)
    return (
      <Badge color="orange" variant="light">
        Full
      </Badge>
    );
  return (
    <Badge color="green" variant="light">
      Open
    </Badge>
  );
}
