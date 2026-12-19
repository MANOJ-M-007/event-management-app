import {
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { CreateEventSchema, type CreateEventInput } from '@event-app/shared';
import { ApiError } from '../../api/client';
import {
  allTimeZones,
  browserTimeZone,
  localInputToPicker,
  pickerToLocalInput,
} from '../../lib/format-date';

export interface EventFormValues {
  title: string;
  description: string;
  startsAtLocal: string;
  endsAtLocal: string | null;
  timezone: string;
  venue: string;
  capacity: number | string;
  status: 'DRAFT' | 'PUBLISHED';
}

export const emptyEventForm = (): EventFormValues => ({
  title: '',
  description: '',
  startsAtLocal: '',
  endsAtLocal: null,
  timezone: browserTimeZone(),
  venue: '',
  capacity: 50,
  status: 'DRAFT',
});

/**
 * Create/edit form. It validates with the SAME Zod schema the API uses (from packages/shared),
 * so the browser and server agree on every rule. Server-side errors (e.g. "capacity below
 * registrations") are shown on the matching field.
 */
export function EventForm(props: {
  initialValues: EventFormValues;
  submitLabel: string;
  disabled?: boolean;
  /** Minimum allowed capacity, shown as a hint when editing an event with registrations. */
  minCapacity?: number;
  onSubmit: (input: CreateEventInput) => Promise<unknown>;
  onCancel: () => void;
}) {
  const form = useForm<EventFormValues>({
    mode: 'controlled',
    initialValues: props.initialValues,
    validate: schemaResolver(CreateEventSchema, { sync: true }),
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await props.onSubmit(CreateEventSchema.parse(values));
    } catch (err) {
      // The page already showed a notification; also mark the fields the server rejected.
      if (err instanceof ApiError && err.fields) form.setErrors(err.fields);
    }
  });

  const today = new Date().toISOString().slice(0, 10);
  const timeZones = allTimeZones([props.initialValues.timezone]);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset disabled={props.disabled} style={{ border: 0, padding: 0, margin: 0 }}>
        <Stack gap="md">
          <TextInput
            label="Title"
            placeholder="React Kochi Meetup"
            withAsterisk
            {...form.getInputProps('title')}
          />
          <Textarea
            label="Description"
            placeholder="What will happen, who it is for, what to bring"
            autosize
            minRows={4}
            withAsterisk
            {...form.getInputProps('description')}
          />

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <DateTimePicker
              label="Starts"
              placeholder="Pick date and time"
              withAsterisk
              valueFormat="DD MMM YYYY, hh:mm A"
              minDate={today}
              timePickerProps={{ format: '12h' }}
              value={localInputToPicker(form.values.startsAtLocal)}
              onChange={(v) => form.setFieldValue('startsAtLocal', pickerToLocalInput(v))}
              error={form.errors.startsAtLocal}
            />
            <DateTimePicker
              label="Ends (optional)"
              placeholder="Pick date and time"
              clearable
              valueFormat="DD MMM YYYY, hh:mm A"
              minDate={today}
              timePickerProps={{ format: '12h' }}
              value={localInputToPicker(form.values.endsAtLocal)}
              onChange={(v) => form.setFieldValue('endsAtLocal', v ? pickerToLocalInput(v) : null)}
              error={form.errors.endsAtLocal}
            />
          </SimpleGrid>

          <Select
            label="Time zone"
            description="The times above are in this zone. Attendees see them converted too."
            searchable
            withAsterisk
            data={timeZones}
            nothingFoundMessage="No matching time zone"
            {...form.getInputProps('timezone')}
          />

          <TextInput
            label="Venue or location"
            placeholder="Infopark Phase 1, Kochi"
            withAsterisk
            {...form.getInputProps('venue')}
          />

          <NumberInput
            label="Maximum attendees"
            description={
              props.minCapacity
                ? `At least ${props.minCapacity} (current active registrations).`
                : undefined
            }
            min={1}
            allowDecimal={false}
            allowNegative={false}
            withAsterisk
            {...form.getInputProps('capacity')}
          />

          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Status
            </Text>
            <SegmentedControl
              data={[
                { label: 'Draft (only you can see it)', value: 'DRAFT' },
                { label: 'Published (open for registration)', value: 'PUBLISHED' },
              ]}
              {...form.getInputProps('status')}
            />
          </Stack>

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={props.onCancel}>
              Back
            </Button>
            <Button type="submit" loading={form.submitting}>
              {props.submitLabel}
            </Button>
          </Group>
        </Stack>
      </fieldset>
    </form>
  );
}
