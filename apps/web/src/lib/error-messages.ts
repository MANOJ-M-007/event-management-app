import { ApiError } from '../api/client';

const MESSAGES: Record<string, string> = {
  NETWORK_ERROR: 'Cannot reach the server. Check your connection and try again.',
  UNAUTHENTICATED: 'Your session has ended. Please log in again.',
  FORBIDDEN: 'Your account does not have access to this.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  EMAIL_TAKEN: 'An account with this email already exists. Try logging in.',
  EVENT_NOT_FOUND: 'This event does not exist or is no longer available.',
  EVENT_FULL: 'Sorry, this event is full.',
  EVENT_NOT_OPEN: 'This event has been canceled, so registration is closed.',
  EVENT_STARTED: 'This event has already started.',
  ALREADY_REGISTERED: 'You are already registered for this event.',
  REGISTRATION_NOT_FOUND: 'This registration no longer exists.',
  INTERNAL_ERROR: 'Something went wrong on our side. Please try again.',
};

/**
 * A friendly message for any error. Known codes get our own wording; for business-rule errors
 * that carry specifics (e.g. "Capacity cannot be lower than the 3 active registrations"), the
 * server's message is used.
 */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'VALIDATION_ERROR' || err.code === 'CAPACITY_BELOW_REGISTRATIONS') {
      return err.message;
    }
    if (err.code === 'INVALID_STATUS_CHANGE') return err.message;
    return MESSAGES[err.code] ?? err.message;
  }
  return MESSAGES.INTERNAL_ERROR!;
}
