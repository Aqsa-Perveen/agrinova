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
  // Health checks run from monitoring every few seconds; they must never be
  // rate-limited or use up the budget of real users behind the same address.
  skip: (req) => req.path === '/health',
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a few minutes and try again.',
    },
  },
});

// Inquiry aur booking banana: 30 / ghanta / user (plan ka rule). Login ke baad
// chalta hai, is liye `req.user` maujood hota hai. Tests mein band.
export const inquiryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  keyGenerator: (req) => `user:${req.user?.id ?? 'anonymous'}`,
  message: rateLimitMessage,
});

// Booking banana: 30 / ghanta / user (inquiry wala hi rule).
export const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  keyGenerator: (req) => `user:${req.user?.id ?? 'anonymous'}`,
  message: rateLimitMessage,
});

// Image upload: 20 / ghanta / user (plan ka rule). Login ke baad chalta hai.
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  keyGenerator: (req) => `user:${req.user?.id ?? 'anonymous'}`,
  message: rateLimitMessage,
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
