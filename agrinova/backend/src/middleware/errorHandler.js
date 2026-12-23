// Do aakhri middleware: pehla 404 ke liye, doosra har error ke liye.
// 5xx par user ko sirf aam paigham jata hai; asli wajah sirf log mein.

import { AppError, notFound } from '../lib/errors.js';

export function notFoundHandler(req, _res, next) {
  next(notFound(`No route for ${req.method} ${req.originalUrl}`));
}

// Express error handler ki chaar arguments zaroori hain, chahe next istemal na ho.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const isAppError = err instanceof AppError;

  // Express / body-parser errors (malformed JSON, body too large, bad URL
  // encoding) carry a 4xx status of their own. They are client mistakes, not
  // server crashes, so keep their status instead of turning them into a 500.
  const rawStatus = Number.isInteger(err?.status)
    ? err.status
    : Number.isInteger(err?.statusCode)
      ? err.statusCode
      : 500;
  const isClientError = !isAppError && rawStatus >= 400 && rawStatus < 500;
  const status = isAppError ? err.status : isClientError ? rawStatus : 500;

  if (status >= 500) {
    (req.log || console).error({ err }, 'Unhandled error');
  }

  // Agar jawab pehle hi bhej diya gaya ho to Express ko sambhalne do.
  if (res.headersSent) return next(err);

  const body = {
    error: {
      code: isAppError ? err.code : isClientError ? 'BAD_REQUEST' : 'INTERNAL_ERROR',
      message: isAppError
        ? err.message
        : isClientError
          ? 'The request could not be processed.'
          : 'Something went wrong. Please try again.',
      requestId: req.id,
    },
  };

  if (isAppError && err.fields) body.error.fields = err.fields;

  res.status(status).json(body);
}
