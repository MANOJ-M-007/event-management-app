import type { Request, Response } from 'express';
import { LoginSchema, SignupSchema, type PublicUser } from '@event-app/shared';
import { isProduction } from '../config/env.js';
import { AUTH_COOKIE, TOKEN_TTL_SECONDS, signToken } from '../lib/jwt.js';
import * as authService from '../services/auth.service.js';

// httpOnly: JavaScript in the page cannot read the token (protects against XSS token theft).
// sameSite=lax: the browser won't send it on cross-site POSTs (basic CSRF protection).
// secure: HTTPS-only in production.
function setAuthCookie(res: Response, user: PublicUser) {
  res.cookie(AUTH_COOKIE, signToken(user.id), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  });
}

export async function signup(req: Request, res: Response) {
  const input = SignupSchema.parse(req.body);
  const user = await authService.signup(input);
  setAuthCookie(res, user);
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response) {
  const input = LoginSchema.parse(req.body);
  const user = await authService.login(input);
  setAuthCookie(res, user);
  res.json({ user });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE, { path: '/' });
  res.status(204).end();
}

export function me(req: Request, res: Response) {
  res.json({ user: req.user });
}
