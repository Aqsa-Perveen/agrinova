// Server ka entry point: app banao, port par suno, aur band hone par saaf exit.
// Agar database abhi se na chale to server phir bhi chalta hai — /health batayega.

import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './db/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    `AgriNova API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
  logger.info(`Health check: http://localhost:${env.PORT}/api/v1/health`);
});

// Ctrl+C ya deploy ka stop signal: pehle naye requests band, phir database connection.
async function shutdown(signal) {
  logger.info(`${signal} received, shutting down...`);

  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Closed cleanly.');
    process.exit(0);
  });

  // Agar 10 second mein band na ho to zor se band.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
