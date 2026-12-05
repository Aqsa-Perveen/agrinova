// Har request ko ek id deta hai. Error mein wahi id wapas jati hai, is liye
// user ke bheje hue error ko log mein dhoondna aasaan hota hai.

import { randomUUID } from 'node:crypto';

export function requestId(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id = incoming && incoming.length <= 100 ? incoming : randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}
