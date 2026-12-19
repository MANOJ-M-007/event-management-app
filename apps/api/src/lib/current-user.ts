import type { Request } from 'express';
import { ErrorCode, type PublicUser } from '@event-app/shared';
import { AppError } from './app-error.js';

/** The signed-in user. Only call on routes behind `authenticate`. */
export function currentUser(req: Request): PublicUser {
  if (!req.user) {
    throw new AppError(401, ErrorCode.UNAUTHENTICATED, 'Please sign in to continue');
  }
  return req.user;
}
