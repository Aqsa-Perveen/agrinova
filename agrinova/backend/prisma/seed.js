// Seed script.
//
// Phase 0 mein yeh sirf check karta hai ke database se connection ban raha hai.
// Phase 1 mein yahan districts, pehla admin (ADMIN_EMAIL/ADMIN_PASSWORD se) aur
// development wala demo data aayega.

import { prisma } from '../src/db/prisma.js';

async function main() {
  await prisma.$queryRaw`SELECT 1`;
  console.log('Database connection is working. Seed data comes in Phase 1.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
