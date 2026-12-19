import type { NextFunction, Request, Response } from 'express';
import { ErrorCode } from '@event-app/shared';
import { AppError } from '../lib/app-error.js';
import { AUTH_COOKIE, verifyToken } from '../lib/jwt.js';
import { findUserById } from '../services/auth.service.js';

/**
 * Requires a valid login cookie. Loads the user from the database on every request, so a
 * deleted user (or a changed role) takes effect immediately instead of when the token expires.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[AUTH_COOKIE];
  const userId = typeof token === 'string' ? verifyToken(token) : null;
  const user = userId ? await findUserById(userId) : null;
  if (!user) {
    throw new AppError(401, ErrorCode.UNAUTHENTICATED, 'Please sign in to continue');
  }
  req.user = user;
  next();
}
