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
  const status = isAppError ? err.status : 500;

  if (status >= 500) {
    (req.log || console).error({ err }, 'Unhandled error');
  }

  // Agar jawab pehle hi bhej diya gaya ho to Express ko sambhalne do.
  if (res.headersSent) return next(err);

  const body = {
    error: {
      code: isAppError ? err.code : 'INTERNAL_ERROR',
      message: isAppError ? err.message : 'Something went wrong. Please try again.',
      requestId: req.id,
    },
  };

  if (isAppError && err.fields) body.error.fields = err.fields;

  res.status(status).json(body);
}
