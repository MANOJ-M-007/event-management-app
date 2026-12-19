import { useMemo } from 'react';
import { Alert, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle } from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router';
import type { CreateEventInput } from '@event-app/shared';
import { EventForm, emptyEventForm, type EventFormValues } from '../components/events/EventForm';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingRows } from '../components/feedback/LoadingState';
import { useCreateEvent, useOrganizerEvent, useUpdateEvent } from '../hooks/useOrganizer';
import { errorMessage } from '../lib/error-messages';
import { isoToLocalInput } from '../lib/format-date';

/** /organizer/events/new and /organizer/events/:id/edit */
export function EventFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const existing = useOrganizerEvent(id);
  const create = useCreateEvent();
  const update = useUpdateEvent(id ?? '');

  const initialValues = useMemo<EventFormValues | null>(() => {
    if (!isEdit) return emptyEventForm();
    const e = existing.data;
    if (!e) return null;
    return {
      title: e.title,
      description: e.description,
      startsAtLocal: isoToLocalInput(e.startsAt, e.timezone) ?? '',
      endsAtLocal: isoToLocalInput(e.endsAt, e.timezone),
      timezone: e.timezone,
      venue: e.venue,
      capacity: e.capacity,
      status: e.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
    };
  }, [isEdit, existing.data]);

  const handleSubmit = async (input: CreateEventInput) => {
    try {
      if (isEdit) {
        // The edit form always sends the whole schedule, so a missing end time clears it.
        await update.mutateAsync({ ...input, endsAtLocal: input.endsAtLocal ?? null });
        notifications.show({ color: 'green', message: 'Event updated.' });
      } else {
        await create.mutateAsync(input);
        notifications.show({
          color: 'green',
          message: input.status === 'PUBLISHED' ? 'Event published.' : 'Draft saved.',
        });
      }
      navigate('/organizer');
    } catch (err) {
      notifications.show({ color: 'red', title: 'Could not save', message: errorMessage(err) });
      throw err;
    }
  };

  const title = isEdit ? 'Edit event' : 'New event';

  if (isEdit && existing.isPending) return <LoadingRows rows={6} />;
  if (isEdit && existing.isError) {
    return <ErrorState error={existing.error} onRetry={() => void existing.refetch()} />;
  }

  const e = existing.data;
  const locked = Boolean(e && (e.status === 'CANCELED' || e.hasStarted));

  return (
    <Stack maw={760} mx="auto" gap="lg">
      <div>
        <Title order={1}>{title}</Title>
        {e && (
          <Text c="dimmed">
            {e.registeredCount} active registration(s) · {e.placesLeft} place(s) left
          </Text>
        )}
      </div>
      {locked && (
        <Alert color="yellow" variant="light" icon={<IconInfoCircle size={18} />}>
          {e?.status === 'CANCELED'
            ? 'This event is canceled and can no longer be edited.'
            : 'This event has started and can no longer be edited.'}
        </Alert>
      )}
      <Paper withBorder radius="md" p="lg">
        {initialValues && (
          <EventForm
            key={id ?? 'new'}
            initialValues={initialValues}
            submitLabel={isEdit ? 'Save changes' : 'Create event'}
            disabled={locked}
            minCapacity={e?.registeredCount || undefined}
            onSubmit={handleSubmit}
            onCancel={() => navigate('/organizer')}
          />
        )}
      </Paper>
    </Stack>
  );
}
