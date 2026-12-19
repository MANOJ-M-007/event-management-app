import type { NextFunction, Request, Response } from 'express';
import { ErrorCode, type Role } from '@event-app/shared';
import { AppError } from '../lib/app-error.js';

/** Must run after `authenticate`. Rejects signed-in users with the wrong role (403). */
export function requireRole(role: Role) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError(401, ErrorCode.UNAUTHENTICATED, 'Please sign in to continue');
    }
    if (req.user.role !== role) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'You do not have access to this action');
    }
    next();
  };
}
