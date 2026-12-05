// GET /api/v1/health — server aur database zinda hain ya nahi.
// Database na chale to HTTP 503 aur db: "down" (server khud chalta rahega).

import { prisma } from '../../db/prisma.js';

const DB_TIMEOUT_MS = 3000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Database did not answer in time')), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function getHealth(req, res) {
  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, DB_TIMEOUT_MS);
    res.json({ status: 'ok', db: 'up' });
  } catch (err) {
    (req.log || console).warn({ err }, 'Health check: database is not reachable');
    res.status(503).json({ status: 'error', db: 'down' });
  }
}
