// Request body/query ko Zod schema se check karta hai.
// Validation fail ho to 422 aur har field ka saaf paigham jata hai:
// { error: { code: 'VALIDATION_ERROR', message, fields: { email: '...' }, requestId } }

import { validationFailed } from '../lib/errors.js';

const fieldErrors = (error) => {
  const fields = {};

  for (const issue of error.issues) {
    // Unknown field (strict schema): har extra field ka apna paigham.
    if (issue.code === 'unrecognized_keys' && issue.keys?.length) {
      for (const key of issue.keys) {
        if (!fields[key]) fields[key] = 'This field is not allowed here.';
      }
      continue;
    }

    const key = issue.path.length ? String(issue.path[0]) : 'body';
    if (!fields[key]) fields[key] = issue.message;
  }

  return fields;
};

export function validateBody(schema) {
  return function validateRequestBody(req, _res, next) {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      return next(validationFailed(fieldErrors(result.error)));
    }

    // Parsed data (trimmed, lowercase email, numbers) aage jata hai.
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema) {
  return function validateRequestQuery(req, _res, next) {
    const result = schema.safeParse(req.query ?? {});

    if (!result.success) {
      return next(validationFailed(fieldErrors(result.error)));
    }

    // Express 5 mein req.query read-only hai, is liye alag property.
    req.validatedQuery = result.data;
    next();
  };
}
