// Environment variables padho aur check karo. Koi cheez ghalat ho to server
// shuru hi na ho — aadha-adhoor config ke saath chalna sab se bara masla hota hai.

import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().optional(),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters')
    .refine(
      (value) => !value.includes('change_me'),
      'JWT_ACCESS_SECRET is still the example value. Make a new random one.',
    ),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters')
    .refine(
      (value) => !value.includes('change_me'),
      'JWT_REFRESH_SECRET is still the example value. Make a new random one.',
    ),

  CORS_ORIGIN: z.string().url('CORS_ORIGIN must be a full URL like http://localhost:5173'),

  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  UPLOAD_DIR: z.string().min(1).default('uploads'),
  ML_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  ML_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),

  // Seed (`npm run db:seed`) ke liye. Server in ke baghair bhi chalta hai,
  // lekin seed inko maangta hai.
  ADMIN_EMAIL: z.string().email('ADMIN_EMAIL must be a valid email').optional(),
  ADMIN_PASSWORD: z
    .string()
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters')
    .refine(
      (value) => !value.includes('CHANGE_ME'),
      'ADMIN_PASSWORD is still the example value. Make a new one.',
    )
    .optional(),
  DEMO_PASSWORD: z
    .string()
    .min(8, 'DEMO_PASSWORD must be at least 8 characters')
    .refine(
      (value) => !value.includes('CHANGE_ME'),
      'DEMO_PASSWORD is still the example value. Make a new one.',
    )
    .optional(),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  const lines = result.error.issues.map(
    (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
  );

  console.error(
    [
      '',
      'Server could not start: .env has a problem.',
      ...lines,
      '',
      'Fix .env (compare it with .env.example) and run npm run dev again.',
      'Tip: npm run check:env checks the file without starting the server.',
      '',
    ].join('\n'),
  );

  process.exit(1);
}

const data = result.data;

// Tests ke liye humesha test database. Development kabhi test data se na bhare.
const databaseUrl =
  data.NODE_ENV === 'test' ? data.TEST_DATABASE_URL || data.DATABASE_URL : data.DATABASE_URL;

export const env = Object.freeze({
  ...data,
  databaseUrl,
  isDevelopment: data.NODE_ENV === 'development',
  isTest: data.NODE_ENV === 'test',
  isProduction: data.NODE_ENV === 'production',
});
