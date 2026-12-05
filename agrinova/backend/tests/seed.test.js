// Phase 1 ka test: tables banti hain aur seed do dafa chalane par duplicate
// records nahi bante.
//
// Yeh test asli MySQL (test database) par chalta hai. Agar database na mila to
// skip hota hai aur saaf batata hai — jhooti kamyabi nahi dikhata.

import { execSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { DISTRICTS } from '../prisma/data/districts.js';
import { runSeed } from '../prisma/seed.js';

async function databaseIsReachable() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const dbUp = await databaseIsReachable();

if (!dbUp) {
  console.warn(
    'Skipping seed test: test database se connection nahi bana. ' +
      'MySQL chalu karein aur .env mein TEST_DATABASE_URL theek karein.',
  );
}

describe.skipIf(!dbUp)('Phase 1: schema aur seed', () => {
  beforeAll(() => {
    // Migrations test database par lagao (development database ko haath nahi lagta).
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('seed do dafa chalne par duplicate nahi banata', async () => {
    const first = await runSeed({ demo: true });
    const second = await runSeed({ demo: true });

    expect(second).toEqual(first);

    const users = await prisma.user.findMany({ select: { email: true } });
    const emails = users.map((user) => user.email);
    expect(new Set(emails).size).toBe(emails.length);

    expect(await prisma.district.count()).toBe(DISTRICTS.length);
    expect(await prisma.serviceCrop.count()).toBeGreaterThan(0);
    expect(await prisma.activityUser.count()).toBeGreaterThan(0);
  }, 120_000);

  it('admin role admin hai aur demo farmers exist karte hain', async () => {
    const admin = await prisma.user.findFirst({ where: { role: 'admin', email: env.ADMIN_EMAIL } });
    expect(admin).toBeTruthy();
    expect(admin.registrationStatus).toBe('approved');

    const farmers = await prisma.user.count({ where: { role: 'farmer' } });
    expect(farmers).toBeGreaterThan(0);
  });
});
