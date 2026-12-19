import type { ErrorCode } from '@event-app/shared';

/**
 * An expected error with an HTTP status and a machine-readable code.
 * Services throw these; the error-handler middleware turns them into JSON responses.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
