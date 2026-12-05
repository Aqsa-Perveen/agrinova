// Basic rate limits (plan ke security checklist se).

import rateLimit from 'express-rate-limit';

import { env } from '../config/env.js';

const rateLimitMessage = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please wait a few minutes and try again.',
  },
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    },
  },
});

// Login aur register: 10 koshish / 15 minute / IP. Tests mein band, warna test
// khud hi limit tak pahunch jate hain.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait 15 minutes and try again.',
    },
  },
});
