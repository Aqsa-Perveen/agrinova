// Phase 2 ke tests: register, login, lockout, refresh rotation, logout,
// change-password, profile update aur preferences.
//
// Yeh asli MySQL (test database) par chalte hain. Database na mile to skip.

import { execSync } from 'node:child_process';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { createApp } from '../src/app.js';

const app = createApp();

const PASSWORD = 'Password@123';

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
    'Skipping auth tests: test database se connection nahi bana. ' +
      'MySQL chalu karein aur .env mein TEST_DATABASE_URL theek karein.',
  );
}

async function resetDatabase() {
  // Bache hue records pehle hatao (foreign keys ki tarteeb).
  await prisma.activityUser.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.sharedPlanResponse.deleteMany();
  await prisma.recommendation.deleteMany();
  await prisma.report.deleteMany();
  await prisma.inquiry.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.serviceCrop.deleteMany();
  await prisma.service.deleteMany();
  await prisma.image.deleteMany();
  await prisma.harvest.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.user.deleteMany();
  await prisma.district.deleteMany();
}

const registerFarmer = (email, extra = {}) =>
  request(app)
    .post('/api/v1/auth/register/farmer')
    .send({ fullName: 'Test Farmer', email, password: PASSWORD, district: 'Sahiwal', ...extra });

const cookieOf = (res) => (res.headers['set-cookie'] ?? []).map((line) => line.split(';')[0]);

describe.skipIf(!dbUp)('Phase 2: auth', () => {
  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a farmer as approved and returns a token, not the password hash', async () => {
    const res = await registerFarmer('farmer1@test.local');

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('farmer');
    expect(res.body.user.registrationStatus).toBe('approved');
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
    expect(cookieOf(res).join(';')).toContain('agrinova_refresh=');

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`);

    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('farmer1@test.local');
  });

  it('never lets admin register, and the role cannot come from the body', async () => {
    const admin = await request(app)
      .post('/api/v1/auth/register/admin')
      .send({ fullName: 'Fake Admin', email: 'fake.admin@test.local', password: PASSWORD });

    expect(admin.status).toBe(400);

    const smuggled = await request(app)
      .post('/api/v1/auth/register/buyer')
      .send({
        fullName: 'Sneaky Buyer',
        email: 'sneaky@test.local',
        password: PASSWORD,
        role: 'admin',
      });

    expect(smuggled.status).toBe(422);
    expect(smuggled.body.error.fields.role).toBeTruthy();
  });

  it('creates providers as pending and rejects duplicate emails', async () => {
    const provider = await request(app)
      .post('/api/v1/auth/register/storage_provider')
      .send({
        fullName: 'Store Owner',
        email: 'store@test.local',
        password: PASSWORD,
        businessName: 'Test Godown',
      });

    expect(provider.status).toBe(201);
    expect(provider.body.user.registrationStatus).toBe('pending');

    const duplicate = await registerFarmer('farmer1@test.local');
    expect(duplicate.status).toBe(409);
  });

  it('logs in, and says the same thing for a wrong password', async () => {
    const ok = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'farmer1@test.local', password: PASSWORD });

    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();

    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'farmer1@test.local', password: 'WrongPassword1' });

    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe('Email or password is incorrect.');

    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@test.local', password: 'WrongPassword1' });

    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe('Email or password is incorrect.');
  });

  it('locks the account for 15 minutes after five failed logins', async () => {
    await registerFarmer('locked@test.local', { fullName: 'Locked Farmer' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'locked@test.local', password: 'WrongPassword1' });

      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'locked@test.local', password: PASSWORD });

    expect(blocked.status).toBe(429);

    const row = await prisma.user.findUnique({ where: { email: 'locked@test.local' } });
    expect(row.failedLoginCount).toBe(5);
    expect(row.lockedUntil.getTime()).toBeGreaterThan(Date.now());
  });

  it('blocks a suspended account with the frontend message', async () => {
    await prisma.user.create({
      data: {
        role: 'buyer',
        email: 'suspended@test.local',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        fullName: 'Suspended Buyer',
        active: false,
      },
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'suspended@test.local', password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe(
      'This account is suspended. Contact the AgriNova support team.',
    );
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const registered = await registerFarmer('rotate@test.local');
    const oldCookie = cookieOf(registered)[0];

    const firstRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', oldCookie)
      .set('X-Requested-With', 'agrinova')
      .send({});

    expect(firstRefresh.status).toBe(200);
    expect(firstRefresh.body.accessToken).toBeTruthy();

    const newCookie = cookieOf(firstRefresh)[0];
    expect(newCookie).not.toBe(oldCookie);

    // Purana token dobara = chori ka shak.
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', oldCookie)
      .set('X-Requested-With', 'agrinova')
      .send({});

    expect(reuse.status).toBe(401);

    // Naya token bhi ab band hona chahiye (poori family revoke).
    const afterTheft = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', newCookie)
      .set('X-Requested-With', 'agrinova')
      .send({});

    expect(afterTheft.status).toBe(401);
  });

  it('requires the custom header on refresh', async () => {
    const registered = await registerFarmer('csrf@test.local');
    const cookie = cookieOf(registered)[0];

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie).send({});

    expect(res.status).toBe(403);
  });

  it('logs out by revoking the refresh token', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/register/farmer')
      .send({ fullName: 'Logout Farmer', email: 'logout@test.local', password: PASSWORD });

    const logout = await agent.post('/api/v1/auth/logout').send({});
    expect(logout.status).toBe(204);

    const refresh = await agent
      .post('/api/v1/auth/refresh')
      .set('X-Requested-With', 'agrinova')
      .send({});

    expect(refresh.status).toBe(401);
  });

  it('changes the password only with the current one and revokes old sessions', async () => {
    const agent = request.agent(app);
    const registered = await agent
      .post('/api/v1/auth/register/farmer')
      .send({ fullName: 'Password Farmer', email: 'password@test.local', password: PASSWORD });

    const token = registered.body.accessToken;
    const oldCookie = cookieOf(registered)[0];

    const wrong = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'NotMyPassword1', newPassword: 'BrandNew@123' });

    expect(wrong.status).toBe(401);

    const changed = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: PASSWORD, newPassword: 'BrandNew@123' });

    expect(changed.status).toBe(204);

    const oldSession = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', oldCookie)
      .set('X-Requested-With', 'agrinova')
      .send({});
    expect(oldSession.status).toBe(401);

    const oldPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'password@test.local', password: PASSWORD });
    expect(oldPassword.status).toBe(401);

    const newPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'password@test.local', password: 'BrandNew@123' });
    expect(newPassword.status).toBe(200);
  });

  it('updates only whitelisted profile fields', async () => {
    const registered = await registerFarmer('profile@test.local');
    const token = registered.body.accessToken;

    const updated = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Updated Name', village: 'Harappa' });

    expect(updated.status).toBe(200);
    expect(updated.body.user.fullName).toBe('Updated Name');
    expect(updated.body.user.village).toBe('Harappa');

    const forbiddenField = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ active: false });

    expect(forbiddenField.status).toBe(422);

    const duplicateEmail = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'farmer1@test.local' });

    expect(duplicateEmail.status).toBe(409);
  });

  it('reads and saves notification preferences', async () => {
    const registered = await registerFarmer('prefs@test.local');
    const token = registered.body.accessToken;

    const initial = await request(app)
      .get('/api/v1/users/me/preferences')
      .set('Authorization', `Bearer ${token}`);

    expect(initial.status).toBe(200);
    expect(initial.body.preferences.marketDigest).toBe(false);

    const saved = await request(app)
      .put('/api/v1/users/me/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ marketDigest: true, compact: true });

    expect(saved.status).toBe(200);
    expect(saved.body.preferences.marketDigest).toBe(true);
    expect(saved.body.preferences.compact).toBe(true);
  });
});
