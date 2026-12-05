// Phase 4 ke tests: inquiry banana (duplicate par 409), accept par harvest
// reserved + phone copy, withdraw, aur notifications/activities endpoints.
//
// Asli MySQL (test database) par chalte hain; database na mile to skip.

import { execSync } from 'node:child_process';

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';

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
    'Skipping Phase 4 tests: test database se connection nahi bana. ' +
      'MySQL chalu karein aur .env mein TEST_DATABASE_URL theek karein.',
  );
}

async function resetDatabase() {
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

async function register(role, email, extra = {}) {
  const res = await request(app)
    .post(`/api/v1/auth/register/${role}`)
    .send({
      fullName: `${role} account`,
      email,
      password: PASSWORD,
      district: 'Sahiwal',
      phone: '0300-1234567',
      ...extra,
    });

  expect(res.status).toBe(201);
  return { token: res.body.accessToken, id: res.body.user.id };
}

const auth = (actor) => ({ Authorization: `Bearer ${actor.token}` });

describe.skipIf(!dbUp)('Phase 4: inquiries, notifications and activities', () => {
  let farmer;
  let buyer;
  let otherBuyer;
  let otherFarmer;
  let harvestId;

  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();

    farmer = await register('farmer', 'inquiries.farmer@test.local', {
      fullName: 'Inquiry Farmer',
    });
    buyer = await register('buyer', 'inquiries.buyer@test.local', {
      fullName: 'Inquiry Buyer',
      businessName: 'Buyer Traders',
    });
    otherBuyer = await register('buyer', 'second.buyer@test.local', {
      fullName: 'Second Buyer',
    });
    otherFarmer = await register('farmer', 'second.farmer@test.local', {
      fullName: 'Second Farmer',
    });

    const created = await request(app)
      .post('/api/v1/harvests')
      .set(auth(farmer))
      .send({
        crop: 'Wheat',
        quantity: 100,
        unit: 'maund',
        pricePerUnit: 3900,
        harvestDate: '2026-11-20',
        province: 'Punjab',
        district: 'Sahiwal',
        publish: true,
      });

    expect(created.status).toBe(201);
    harvestId = created.body.id;
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets a buyer send an inquiry and notifies the farmer', async () => {
    const res = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(buyer))
      .send({
        harvestId,
        quantity: 40,
        offeredPrice: 3800,
        message: 'I can pick up next week.',
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.crop).toBe('Wheat');
    expect(res.body.buyerName).toBe('Inquiry Buyer');
    // Phones sirf accept hone ke baad.
    expect(res.body.buyerPhone).toBeNull();
    expect(res.body.farmerPhone).toBeNull();

    const note = await prisma.notification.findFirst({ where: { userId: farmer.id } });
    expect(note.title).toBe('Buyer inquiry received');
    expect(note.message).toContain('Buyer Traders offered PKR 3,800');
    expect(note.isRead).toBe(false);
  });

  it('refuses a second pending inquiry for the same listing with 409', async () => {
    const again = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(buyer))
      .send({ harvestId, quantity: 10, offeredPrice: 3700 });

    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe(
      'You already have a pending inquiry for this listing.',
    );
  });

  it('validates quantity against the listing and blocks the wrong roles', async () => {
    const tooMuch = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(otherBuyer))
      .send({ harvestId, quantity: 500, offeredPrice: 3800 });

    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.error.fields.quantity).toBe('Only 100 maund are available.');

    const farmerTrying = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(farmer))
      .send({ harvestId, quantity: 5, offeredPrice: 3800 });

    expect(farmerTrying.status).toBe(403);
  });

  it('shows each side only its own inquiries', async () => {
    const mine = await request(app).get('/api/v1/inquiries/mine').set(auth(buyer));
    expect(mine.status).toBe(200);
    expect(mine.body.total).toBe(1);
    expect(mine.body.items[0].harvest.id).toBe(harvestId);

    const farmers = await request(app)
      .get('/api/v1/inquiries/mine')
      .set(auth(farmer));
    expect(farmers.body.total).toBe(1);

    const stranger = await request(app)
      .get('/api/v1/inquiries/mine')
      .set(auth(otherFarmer));
    expect(stranger.body.total).toBe(0);
  });

  it('keeps other farmers out and only the owner can respond', async () => {
    const inquiry = await prisma.inquiry.findFirst({ where: { buyerId: buyer.id } });

    const stranger = await request(app)
      .patch(`/api/v1/inquiries/${inquiry.id}/respond`)
      .set(auth(otherFarmer))
      .send({ status: 'accepted' });

    expect(stranger.status).toBe(404);

    const wrongRole = await request(app)
      .patch(`/api/v1/inquiries/${inquiry.id}/respond`)
      .set(auth(buyer))
      .send({ status: 'accepted' });

    expect(wrongRole.status).toBe(403);
  });

  it('accepts an inquiry: harvest reserved, phones copied, buyer notified', async () => {
    const inquiry = await prisma.inquiry.findFirst({ where: { buyerId: buyer.id } });

    const res = await request(app)
      .patch(`/api/v1/inquiries/${inquiry.id}/respond`)
      .set(auth(farmer))
      .send({ status: 'accepted', reply: 'Deal. Call me after 5pm.' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('accepted');
    expect(res.body.reply).toBe('Deal. Call me after 5pm.');
    expect(res.body.buyerPhone).toBe('0300-1234567');
    expect(res.body.farmerPhone).toBe('0300-1234567');

    const harvest = await prisma.harvest.findUnique({ where: { id: harvestId } });
    expect(harvest.availability).toBe('reserved');

    const note = await prisma.notification.findFirst({
      where: { userId: buyer.id, type: 'inquiry' },
    });
    expect(note.title).toBe('Farmer accepted your inquiry');
    expect(note.message).toContain('accepted your offer for Wheat');

    const second = await request(app)
      .patch(`/api/v1/inquiries/${inquiry.id}/respond`)
      .set(auth(farmer))
      .send({ status: 'declined' });

    expect(second.status).toBe(409);
  });

  it('lets a buyer withdraw only a pending inquiry', async () => {
    const created = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(otherBuyer))
      .send({ harvestId, quantity: 10, offeredPrice: 3500 });

    expect(created.status).toBe(201);

    const withdrawn = await request(app)
      .post(`/api/v1/inquiries/${created.body.id}/withdraw`)
      .set(auth(otherBuyer));

    expect(withdrawn.status).toBe(200);
    expect(withdrawn.body.status).toBe('withdrawn');

    const again = await request(app)
      .post(`/api/v1/inquiries/${created.body.id}/withdraw`)
      .set(auth(otherBuyer));

    expect(again.status).toBe(409);

    const accepted = await prisma.inquiry.findFirst({ where: { buyerId: buyer.id } });
    const notMine = await request(app)
      .post(`/api/v1/inquiries/${accepted.id}/withdraw`)
      .set(auth(otherBuyer));

    expect(notMine.status).toBe(404);
  });

  it('reads, marks and clears notifications', async () => {
    const count = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(auth(buyer));

    expect(count.status).toBe(200);
    expect(count.body.unread).toBe(1);

    const list = await request(app).get('/api/v1/notifications').set(auth(buyer));
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].read).toBe(false);

    const id = list.body.items[0].id;
    const read = await request(app)
      .post(`/api/v1/notifications/${id}/read`)
      .set(auth(buyer));

    expect(read.status).toBe(200);

    const afterRead = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set(auth(buyer));
    expect(afterRead.body.unread).toBe(0);

    const missing = await request(app)
      .post('/api/v1/notifications/does-not-exist/read')
      .set(auth(buyer));
    expect(missing.status).toBe(404);

    const cleared = await request(app).delete('/api/v1/notifications').set(auth(buyer));
    expect(cleared.status).toBe(204);
    expect(await prisma.notification.count({ where: { userId: buyer.id } })).toBe(0);
  });

  it('returns the activity feed for the people involved only', async () => {
    const farmerFeed = await request(app).get('/api/v1/activities').set(auth(farmer));
    expect(farmerFeed.status).toBe(200);
    expect(farmerFeed.body.total).toBeGreaterThan(0);
    expect(farmerFeed.body.items[0].type).toBe('inquiry');

    const stranger = await request(app)
      .get('/api/v1/activities')
      .set(auth(otherFarmer));
    expect(stranger.status).toBe(200);
    expect(stranger.body.total).toBe(0);
  });
});
