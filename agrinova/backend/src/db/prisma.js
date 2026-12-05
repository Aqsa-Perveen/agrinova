// Poore server ke liye ek hi Prisma client. Har request par naya banana
// connections khatam kar deta hai.

import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

export const prisma = new PrismaClient({
  datasourceUrl: env.databaseUrl,
  log: env.isDevelopment ? ['warn', 'error'] : ['error'],
});
