import type { NextFunction, Request, Response } from 'express';
import { AUTH_COOKIE, verifyToken } from '../lib/jwt.js';
import { findUserById } from '../services/auth.service.js';

/**
 * For public routes that show extra info to signed-in users (e.g. "You're registered").
 * Sets req.user when a valid cookie is present; never rejects the request.
 */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[AUTH_COOKIE];
  const userId = typeof token === 'string' ? verifyToken(token) : null;
  if (userId) {
    req.user = (await findUserById(userId)) ?? undefined;
  }
  next();
}
