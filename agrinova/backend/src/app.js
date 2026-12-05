// Express app yahan banti hai (server.js se alag), taake tests bhi isi app ko
// import kar sakein — asli port kholne ki zaroorat nahi.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requestId } from './middleware/requestId.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { healthRouter } from './modules/health/routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestId);

  // Har request ka ek line log, usi request id ke saath.
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.id,
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
    }),
  );

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', apiLimiter, healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
