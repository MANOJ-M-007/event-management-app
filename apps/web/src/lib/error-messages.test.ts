import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { errorMessage } from './error-messages';

describe('errorMessage', () => {
  it('uses our own wording for known codes', () => {
    expect(errorMessage(new ApiError(409, 'EVENT_FULL', 'Event is full'))).toBe(
      'Sorry, this event is full.',
    );
  });

  it('keeps the server message when it carries specifics', () => {
    const err = new ApiError(
      409,
      'CAPACITY_BELOW_REGISTRATIONS',
      'Capacity cannot be lower than the 3 active registrations',
    );
    expect(errorMessage(err)).toBe('Capacity cannot be lower than the 3 active registrations');
  });

  it('never shows raw errors for unexpected failures', () => {
    expect(errorMessage(new TypeError('x is undefined'))).toBe(
      'Something went wrong on our side. Please try again.',
    );
  });
});
