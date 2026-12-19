import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { routeTable } from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Express 5 forwards errors thrown in async handlers to errorHandler automatically,
  // so controllers don't need try/catch or an asyncHandler wrapper.
  for (const { prefix, router } of routeTable) {
    app.use(prefix, router);
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
