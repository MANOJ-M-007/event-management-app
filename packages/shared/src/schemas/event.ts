import { z } from 'zod';
import { LocalDateTimeSchema, TimezoneSchema } from './common.js';

export const EventStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'CANCELED']);
export type EventStatus = z.infer<typeof EventStatusSchema>;

/** Organizers choose draft or published; canceling has its own endpoint because it is final. */
const EditableStatusSchema = z.enum(['DRAFT', 'PUBLISHED']);

export const MAX_CAPACITY = 100_000;

const fields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().min(1, 'Description is required').max(5000),
  startsAtLocal: LocalDateTimeSchema,
  endsAtLocal: LocalDateTimeSchema.nullish(),
  timezone: TimezoneSchema,
  venue: z.string().trim().min(2, 'Venue is required').max(300),
  capacity: z
    .number({ error: 'Capacity must be a number' })
    .int('Capacity must be a whole number')
    .min(1, 'Capacity must be at least 1')
    .max(MAX_CAPACITY, `Capacity cannot exceed ${MAX_CAPACITY}`),
};

// Both values are "YYYY-MM-DDTHH:mm" in the same zone, so string comparison is date comparison.
function endsAfterStarts(v: { startsAtLocal?: string; endsAtLocal?: string | null }) {
  return !v.startsAtLocal || !v.endsAtLocal || v.endsAtLocal > v.startsAtLocal;
}
const endsAfterStartsIssue = {
  message: 'End time must be after the start time',
  path: ['endsAtLocal'],
};

export const CreateEventSchema = z
  .object({ ...fields, status: EditableStatusSchema.default('DRAFT') })
  .refine(endsAfterStarts, endsAfterStartsIssue);
export type CreateEventInput = z.infer<typeof CreateEventSchema>;

/**
 * Partial update. The schedule (start, end, time zone) is edited as one group: if `startsAtLocal`
 * is sent, `timezone` must be sent too, and a missing `endsAtLocal` clears the end time.
 * This avoids ambiguous partial edits like "change the zone but keep... which time?".
 */
export const UpdateEventSchema = z
  .object({ ...fields, status: EditableStatusSchema })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
  .refine((v) => (v.startsAtLocal === undefined) === (v.timezone === undefined), {
    message: 'Send the start time and time zone together',
    path: ['timezone'],
  })
  .refine((v) => v.endsAtLocal === undefined || v.startsAtLocal !== undefined, {
    message: 'Send the start time with the end time',
    path: ['startsAtLocal'],
  })
  .refine(endsAfterStarts, endsAfterStartsIssue);
export type UpdateEventInput = z.infer<typeof UpdateEventSchema>;

export const ListEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  q: z.string().trim().max(100).optional(),
});
export type ListEventsQuery = z.infer<typeof ListEventsQuerySchema>;
