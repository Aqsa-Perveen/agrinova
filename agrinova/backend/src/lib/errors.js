// Server ki errors. Har error ka ek code hota hai jo frontend pehchaan sake.
// Format (har error par): { "error": { code, message, fields?, requestId } }

export class AppError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const badRequest = (message, fields) =>
  new AppError(400, 'VALIDATION_ERROR', message, fields);

export const unauthorized = (message = 'Please sign in to continue.') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const forbidden = (message = 'You are not allowed to do this.') =>
  new AppError(403, 'FORBIDDEN', message);

export const notFound = (message = 'Not found.') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message) => new AppError(409, 'CONFLICT', message);

// 422 = input ki shakal theek hai magar values ghalat (Zod ke fields ke saath).
export const validationFailed = (fields) =>
  new AppError(422, 'VALIDATION_ERROR', 'Please check the highlighted fields.', fields);

// Account lock (5 ghalat password) aur rate limits ke liye.
export const tooManyRequests = (message) =>
  new AppError(429, 'TOO_MANY_REQUESTS', message);
