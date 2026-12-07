// GET /api/v1/health — server, database aur ML service ki halat.
// Database na chale to HTTP 503 aur db: "down" (server khud chalta rahega).
// ML service ka band hona 503 nahi deta: advisor rules par chalta rehta hai.

import { prisma } from '../../db/prisma.js';
import { health as mlHealth } from '../../integrations/mlClient.js';

const DB_TIMEOUT_MS = 3000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Database did not answer in time')), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function getHealth(req, res) {
  // 30 second cache mlClient ke andar hai, is liye yeh call sasti hai.
  const ml = await mlHealth();

  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, DB_TIMEOUT_MS);
    res.json({ status: 'ok', db: 'up', ml });
  } catch (err) {
    (req.log || console).warn({ err }, 'Health check: database is not reachable');
    res.status(503).json({ status: 'error', db: 'down', ml });
  }
}
