// Ek hi logger poore server ke liye. Pino JSON likhta hai (padhna aasaan, machine-friendly).
// redact: password, token aur cookie kabhi log mein na aayein.

import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      'passwordHash',
      'token',
      'accessToken',
      'refreshToken',
    ],
    censor: '[hidden]',
  },
  // Test ke waqt log chup rakho, warna output ganda ho jata hai.
  enabled: !env.isTest,
});
