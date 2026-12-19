import { DateTime } from 'luxon';
import { ErrorCode } from '@event-app/shared';
import { AppError } from './app-error.js';

/**
 * Converts a wall-clock time in an IANA zone ("2026-12-26T18:30" in "Asia/Kolkata") to a UTC Date.
 * If the time does not exist (a daylight-saving gap), Luxon moves it forward; that is acceptable.
 */
export function localToUtc(local: string, zone: string, field: string): Date {
  const dt = DateTime.fromISO(local, { zone });
  if (!dt.isValid) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Please check the highlighted fields', {
      [field]: 'Not a valid date and time',
    });
  }
  return dt.toUTC().toJSDate();
}
