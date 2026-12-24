// Express app yahan banti hai (server.js se alag), taake tests bhi isi app ko
// import kar sakein — asli port kholne ki zaroorat nahi.

import { resolve } from 'node:path';

import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requestId } from './middleware/requestId.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { healthRouter } from './modules/health/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { usersRouter } from './modules/users/routes.js';
import { uploadsRouter } from './modules/uploads/routes.js';
import { harvestsRouter } from './modules/harvests/routes.js';
import { marketplaceRouter } from './modules/marketplace/routes.js';
import { inquiriesRouter } from './modules/inquiries/routes.js';
import {
  activitiesRouter,
  notificationsRouter,
} from './modules/notifications/routes.js';
import { providerRouter, servicesRouter } from './modules/services/routes.js';
import { bookingsRouter } from './modules/bookings/routes.js';
import { sharedLogisticsRouter } from './modules/sharedLogistics/routes.js';
import { reportsRouter } from './modules/reports/routes.js';
import { recommendationsRouter } from './modules/recommendations/routes.js';
import { adminRouter } from './modules/admin/routes.js';

export function createApp() {
  const app = express();

  // Behind a reverse proxy (nginx, Render, Heroku, …) trust the first hop so
  // req.ip and the rate limiters see the real client IP instead of the proxy.
  app.set('trust proxy', 1);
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

  // Uploaded photos are loaded by the frontend from this API origin. The default
  // Cross-Origin-Resource-Policy (same-origin) would block them when the static
  // site and the API sit on different origins, so allow cross-origin reads.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Upload ki hui photos browser ko seedha serve hoti hain. Filenames random
  // hain aur badalti nahi, is liye cache karna safe hai.
  app.use(
    '/uploads',
    express.static(resolve(env.UPLOAD_DIR), {
      index: false,
      maxAge: '7d',
      setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    }),
  );

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/uploads', uploadsRouter);
  app.use('/api/v1/harvests', harvestsRouter);
  app.use('/api/v1/marketplace', marketplaceRouter);
  app.use('/api/v1/inquiries', inquiriesRouter);
  app.use('/api/v1/services', servicesRouter);
  app.use('/api/v1/provider', providerRouter);
  app.use('/api/v1/bookings', bookingsRouter);
  app.use('/api/v1/shared-logistics', sharedLogisticsRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/recommendations', recommendationsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/activities', activitiesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
