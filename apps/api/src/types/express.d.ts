import type { PublicUser } from '@event-app/shared';

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware for signed-in requests. */
      user?: PublicUser;
    }
  }
}

export {};
