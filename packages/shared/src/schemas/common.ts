import { z } from 'zod';

export const IdParamSchema = z.object({ id: z.uuid('Invalid id') });

/** True for IANA names such as "Asia/Kolkata". Works in both Node and the browser. */
export function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone.includes('/') || zone === 'UTC';
  } catch {
    return false;
  }
}

export const TimezoneSchema = z.string().refine(isValidTimeZone, 'Choose a valid time zone');

/**
 * A wall-clock date and time WITHOUT a zone, e.g. "2026-12-26T18:30". It is interpreted in the
 * event's `timezone` by the API, which converts it to UTC.
 */
export const LocalDateTimeSchema = z
  .string({ error: 'Choose a date and time' })
  .min(1, 'Choose a date and time')
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Use the format YYYY-MM-DDTHH:mm');
