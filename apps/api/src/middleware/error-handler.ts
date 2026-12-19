import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ErrorCode, type ApiErrorBody } from '@event-app/shared';
import { AppError } from '../lib/app-error.js';

/** Turns every error into the same JSON shape: { error: { code, message, fields? } }. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    const body: ApiErrorBody = {
      error: { code: err.code, message: err.message, fields: err.fields },
    };
    res.status(err.status).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      fields[key] ??= issue.message;
    }
    const body: ApiErrorBody = {
      error: {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Please check the highlighted fields',
        fields,
      },
    };
    res.status(400).json(body);
    return;
  }

  // Malformed JSON body from express.json().
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    err.type === 'entity.parse.failed'
  ) {
    const body: ApiErrorBody = {
      error: { code: ErrorCode.VALIDATION_ERROR, message: 'Request body is not valid JSON' },
    };
    res.status(400).json(body);
    return;
  }

  // Unexpected: log details on the server, never leak them to the client.
  console.error(err);
  const body: ApiErrorBody = {
    error: { code: ErrorCode.INTERNAL_ERROR, message: 'Something went wrong. Please try again.' },
  };
  res.status(500).json(body);
}

export function notFoundHandler(_req: Request, res: Response) {
  const body: ApiErrorBody = { error: { code: ErrorCode.NOT_FOUND, message: 'Route not found' } };
  res.status(404).json(body);
}
