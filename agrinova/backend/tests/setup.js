// Tests ke liye environment. Asli `.env` par bharosa nahi karte, taake test kabhi
// development database ko na chhue: tests hamesha TEST_DATABASE_URL par chalte hain.
//
// Agar `.env` maujood hai to us se TEST_DATABASE_URL le lete hain (taake seed
// wala test asli test database par chal sake). Warna ek fake URL rehta hai aur
// database wale tests khud ko skip kar dete hain.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const envPath = resolve(dirname(fileURLToPath(import.meta.url)), '../.env');

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;

    const value = match[2].replace(/^["'](.*)["']$/, '$1');
    if (!(match[1] in process.env)) process.env[match[1]] = value;
  }
}

// NODE_ENV hamesha test — env.js isi se test database chunta hai.
process.env.NODE_ENV = 'test';
process.env.PORT = '4001';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL || 'mysql://test:test@localhost:3306/agrinova_test';

process.env.TEST_DATABASE_URL = testDatabaseUrl;
process.env.DATABASE_URL = testDatabaseUrl;
// schema.prisma mein directUrl bhi travel karta hai — migrations test database
// par hi lagenge, development database par kabhi nahi.
process.env.MIGRATION_DATABASE_URL = testDatabaseUrl;

process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || 'test_access_secret_that_is_long_enough_0123456789';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'test_refresh_secret_that_is_long_enough_0123456789';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.COOKIE_SECURE = 'false';
process.env.UPLOAD_DIR = 'uploads';
// Tests apna ML stub chalate hain. Default port 9 par kuch nahi sunta, is liye
// koi bhi test jo stub set nahi karta, foran fallback par chala jata hai.
process.env.ML_SERVICE_URL = 'http://127.0.0.1:9';
process.env.ML_TIMEOUT_MS = '300';
process.env.LOG_LEVEL = 'error';

process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@test.local';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test_admin_password';
process.env.DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'test_demo_password';
