// Phase 7 ke tests: shared logistics plans (70 km, stable key, responses),
// reports (create + admin review), admin ki baaqi lists (bookings, inquiries,
// harvests, activities, shared-logistics) aur crop advisor (rules engine
// + history + validation).
//
// Asli MySQL (test database) par chalte hain; database na mile to skip.

import { execSync } from 'node:child_process';

import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { signAccessToken } from '../src/lib/tokens.js';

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
    'Skipping Phase 7 tests: test database se connection nahi bana. ' +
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
  return { token: res.body.accessToken, id: res.body.user.id, role };
}

const auth = (actor) => ({ Authorization: `Bearer ${actor.token}` });

const dayFromToday = (offset) =>
  new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const makeHarvest = (farmerId, crop, quantityKg, district) =>
  prisma.harvest.create({
    data: {
      farmerId,
      crop,
      category: 'Grain',
      quantity: quantityKg,
      unit: 'kg',
      quantityKg,
      pricePerUnit: 100,
      harvestDate: new Date(`${dayFromToday(-2)}T00:00:00.000Z`),
      province: 'Punjab',
      district,
      village: 'Chak 1',
      listingStatus: 'published',
      availability: 'available',
    },
  });

describe.skipIf(!dbUp)('Phase 7: logistics, reports, admin lists, advisor', () => {
  let admin;
  let farmerA;
  let farmerB;
  let farmerC;
  let buyer;
  let storageProvider;
  let transportProvider;
  let harvestA;
  let harvestB;
  let harvestC;
  let transportServiceId;
  let planKey;

  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();

    // Districts (distance ke liye) — Sahiwal aur Okara qareeb (~37 km),
    // Lahore door (~150 km).
    await prisma.district.createMany({
      data: [
        { province: 'Punjab', name: 'Sahiwal', latitude: 30.6682, longitude: 73.1114 },
        { province: 'Punjab', name: 'Okara', latitude: 30.8138, longitude: 73.4534 },
        { province: 'Punjab', name: 'Lahore', latitude: 31.5204, longitude: 74.3587 },
      ],
    });

    const adminRow = await prisma.user.create({
      data: {
        role: 'admin',
        email: 'phase7.admin@test.local',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        fullName: 'Phase 7 Admin',
      },
    });
    admin = { token: signAccessToken(adminRow), id: adminRow.id, role: 'admin' };

    farmerA = await register('farmer', 'phase7.farmer.a@test.local', {
      fullName: 'Farmer A',
      district: 'Sahiwal',
    });
    farmerB = await register('farmer', 'phase7.farmer.b@test.local', {
      fullName: 'Farmer B',
      district: 'Okara',
    });
    farmerC = await register('farmer', 'phase7.farmer.c@test.local', {
      fullName: 'Farmer C',
      district: 'Lahore',
    });
    buyer = await register('buyer', 'phase7.buyer@test.local', {
      fullName: 'Phase Buyer',
      businessName: 'Buyer Traders',
    });
    storageProvider = await register('storage_provider', 'phase7.storage@test.local', {
      fullName: 'Storage Owner',
      businessName: 'Cold Chain Co',
    });
    transportProvider = await register('transport_provider', 'phase7.transport@test.local', {
      fullName: 'Transport Owner',
      businessName: 'Fast Movers',
    });

    // Providers approve (Phase 5 ka flow pehle test ho chuka hai).
    await prisma.user.updateMany({
      where: { id: { in: [storageProvider.id, transportProvider.id] } },
      data: { registrationStatus: 'approved' },
    });

    harvestA = await makeHarvest(farmerA.id, 'Wheat', 1500, 'Sahiwal');
    harvestB = await makeHarvest(farmerB.id, 'Wheat', 1500, 'Okara');
    // Lahore door hai, is liye plan mein nahi aani chahiye.
    harvestC = await makeHarvest(farmerC.id, 'Wheat', 2000, 'Lahore');

    const storageRes = await request(app)
      .post('/api/v1/services')
      .set(auth(storageProvider))
      .send({
        title: 'Phase 7 cold storage',
        province: 'Punjab',
        district: 'Sahiwal',
        capacityKg: 20000,
        availableCapacityKg: 10000,
        pricePerKgPerMonth: 6,
        storageType: 'Cold storage',
        supportedCrops: ['Wheat'],
      });
    expect(storageRes.status).toBe(201);

    const transportRes = await request(app)
      .post('/api/v1/services')
      .set(auth(transportProvider))
      .send({
        title: 'Phase 7 truck service',
        province: 'Punjab',
        district: 'Sahiwal',
        capacityKg: 10000,
        vehicleType: 'Truck',
        baseFee: 2500,
        pricePerKm: 45,
        transportTypes: ['Full truck'],
        serviceAreas: ['Sahiwal', 'Okara', 'Lahore'],
      });
    expect(transportRes.status).toBe(201);
    transportServiceId = transportRes.body.id;

    await prisma.service.updateMany({
      where: { id: { in: [storageRes.body.id, transportServiceId] } },
      data: { listingStatus: 'approved' },
    });
  }, 180_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('builds a 70 km plan with a stable key and fair cost split', async () => {
    const first = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(farmerA));

    expect(first.status).toBe(200);
    expect(first.body.total).toBe(1);

    const plan = first.body.items[0];
    planKey = plan.planKey;

    expect(plan.crop).toBe('Wheat');
    expect(plan.district).toBe('Sahiwal');
    expect(plan.totalKg).toBe(3000);
    expect(plan.participants.map((p) => p.farmerName).sort()).toEqual([
      'Farmer A',
      'Farmer B',
    ]);
    // Phone participant ko milta hai.
    expect(plan.participants[0].phone).toBe('0300-1234567');

    // Transport: 2500 + 45 x 120 = 7900, ek trip, barabar hissa.
    expect(plan.transport.totalCost).toBe(7900);
    expect(plan.transport.trips).toBe(1);
    expect(plan.transport.perFarmer).toHaveLength(2);
    const shares = plan.transport.perFarmer.reduce((sum, p) => sum + p.contribution, 0);
    expect(shares).toBe(7900);

    // Storage: 3000 kg x 6 per kg per month.
    expect(plan.storage.monthlyCost).toBe(18000);

    // Key data badalne par nahi badalti — dobara wohi key.
    const second = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(farmerB));

    expect(second.status).toBe(200);
    expect(second.body.items[0].planKey).toBe(planKey);
    expect(second.body.items[0].totalKg).toBe(3000);

    // Farmer C (Lahore) ka koi plan nahi, aur non-farmer ko 403.
    const distant = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(farmerC));
    expect(distant.body.total).toBe(0);

    const provider = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(transportProvider));
    expect(provider.status).toBe(403);
  });

  it('saves plan responses, notifies the group and rejects outsiders', async () => {
    const accepted = await request(app)
      .post(`/api/v1/shared-logistics/plans/${planKey}/respond`)
      .set(auth(farmerA))
      .send({ response: 'accepted' });

    expect(accepted.status).toBe(200);
    expect(accepted.body.response).toBe('accepted');
    expect(accepted.body.plan.acceptedCount).toBe(1);
    expect(accepted.body.plan.allAccepted).toBe(false);

    const note = await prisma.notification.findFirst({
      where: { userId: farmerB.id, title: 'A neighbour joined your shared plan' },
    });
    expect(note.message).toContain('Farmer A agreed to share the Wheat truck from Sahiwal.');

    await request(app)
      .post(`/api/v1/shared-logistics/plans/${planKey}/respond`)
      .set(auth(farmerB))
      .send({ response: 'accepted' });

    const plans = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(farmerA));
    expect(plans.body.items[0].allAccepted).toBe(true);

    // Plan mein shamil na hone wala farmer 403.
    const outsider = await request(app)
      .post(`/api/v1/shared-logistics/plans/${planKey}/respond`)
      .set(auth(farmerC))
      .send({ response: 'accepted' });
    expect(outsider.status).toBe(403);
    expect(outsider.body.error.message).toBe('You are not part of this group.');

    // Ghalt plan key 404. Galat jawab 422.
    const missing = await request(app)
      .post('/api/v1/shared-logistics/plans/not-a-real-plan/respond')
      .set(auth(farmerA))
      .send({ response: 'accepted' });
    expect(missing.status).toBe(404);

    const badResponse = await request(app)
      .post(`/api/v1/shared-logistics/plans/${planKey}/respond`)
      .set(auth(farmerA))
      .send({ response: 'maybe' });
    expect(badResponse.status).toBe(422);
  });

  it('creates a report, notifies admins and lets them review it once', async () => {
    const tooShort = await request(app)
      .post('/api/v1/reports')
      .set(auth(buyer))
      .send({ targetType: 'harvest', targetId: harvestA.id, reason: 'bad' });

    expect(tooShort.status).toBe(422);
    expect(tooShort.body.error.fields.reason).toBe(
      'Please describe the problem in at least 10 characters.',
    );

    const missing = await request(app)
      .post('/api/v1/reports')
      .set(auth(buyer))
      .send({
        targetType: 'harvest',
        targetId: 'does-not-exist',
        reason: 'This listing looks suspicious to me.',
      });
    expect(missing.status).toBe(404);

    const created = await request(app)
      .post('/api/v1/reports')
      .set(auth(buyer))
      .send({
        targetType: 'harvest',
        targetId: harvestA.id,
        reason: 'The price on this listing looks wrong.',
      });

    expect(created.status).toBe(201);
    expect(created.body.status).toBe('open');
    expect(created.body.reporterName).toBe('Phase Buyer');
    expect(created.body.targetLabel).toBe('Wheat');

    const adminNote = await prisma.notification.findFirst({
      where: { userId: admin.id, title: 'New marketplace report' },
    });
    expect(adminNote.message).toContain('A harvest was reported');

    const list = await request(app)
      .get('/api/v1/admin/reports?status=open')
      .set(auth(admin));
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].targetOwner).toBe('Farmer A');

    // Farmer report review nahi kar sakta.
    const wrongRole = await request(app)
      .post(`/api/v1/admin/reports/${created.body.id}/review`)
      .set(auth(farmerA))
      .send({ status: 'resolved' });
    expect(wrongRole.status).toBe(403);

    const reviewed = await request(app)
      .post(`/api/v1/admin/reports/${created.body.id}/review`)
      .set(auth(admin))
      .send({ status: 'resolved', note: 'We checked the listing.' });

    expect(reviewed.status).toBe(200);
    expect(reviewed.body.status).toBe('resolved');
    expect(reviewed.body.adminNote).toBe('We checked the listing.');

    const reporterNote = await prisma.notification.findFirst({
      where: { userId: buyer.id, title: 'Report resolved' },
    });
    expect(reporterNote.message).toBe(
      'Your report was reviewed by AgriNova support. We checked the listing.',
    );

    const twice = await request(app)
      .post(`/api/v1/admin/reports/${created.body.id}/review`)
      .set(auth(admin))
      .send({ status: 'dismissed' });
    expect(twice.status).toBe(409);
    expect(twice.body.error.message).toBe('This report was already reviewed.');

    // Sirf resolved/dismissed allowed.
    const wrongStatus = await request(app)
      .post(`/api/v1/admin/reports/${created.body.id}/review`)
      .set(auth(admin))
      .send({ status: 'open' });
    expect(wrongStatus.status).toBe(422);
  });

  it('lists bookings, inquiries and activities for the admin', async () => {
    const booking = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmerA))
      .send({
        serviceId: transportServiceId,
        crop: 'Wheat',
        quantityKg: 500,
        date: dayFromToday(15),
        pickupLocation: 'Sahiwal',
        destination: 'Lahore',
        distanceKm: 120,
      });
    expect(booking.status).toBe(201);

    const inquiry = await request(app)
      .post('/api/v1/inquiries')
      .set(auth(buyer))
      .send({ harvestId: harvestA.id, quantity: 100, offeredPrice: 120 });

    expect(inquiry.status).toBe(201);

    const bookings = await request(app).get('/api/v1/admin/bookings').set(auth(admin));
    expect(bookings.status).toBe(200);
    expect(bookings.body.total).toBe(1);
    expect(bookings.body.items[0].farmerName).toBe('Farmer A');
    expect(bookings.body.items[0].providerName).toBe('Fast Movers');

    const filtered = await request(app)
      .get('/api/v1/admin/bookings?kind=storage')
      .set(auth(admin));
    expect(filtered.body.total).toBe(0);

    const inquiries = await request(app)
      .get('/api/v1/admin/inquiries')
      .set(auth(admin));
    expect(inquiries.status).toBe(200);
    expect(inquiries.body.total).toBe(1);
    expect(inquiries.body.items[0].buyerName).toBe('Phase Buyer');

    const activities = await request(app)
      .get('/api/v1/admin/activities')
      .set(auth(admin));
    expect(activities.status).toBe(200);
    expect(activities.body.total).toBeGreaterThan(0);

    const logistics = await request(app)
      .get('/api/v1/admin/shared-logistics')
      .set(auth(admin));
    expect(logistics.status).toBe(200);
    expect(logistics.body.total).toBe(1);
  });

  it('lets the admin list harvests and take one down', async () => {
    const harvests = await request(app)
      .get('/api/v1/admin/harvests?status=published')
      .set(auth(admin));

    expect(harvests.status).toBe(200);
    expect(harvests.body.total).toBe(3);
    expect(harvests.body.items[0].farmerName).toBeTruthy();

    const taken = await request(app)
      .post(`/api/v1/admin/harvests/${harvestC.id}/take-down`)
      .set(auth(admin))
      .send({ reason: 'Duplicate listing' });

    expect(taken.status).toBe(200);
    expect(taken.body.listingStatus).toBe('draft');
    expect(taken.body.adminNote).toBe('Duplicate listing');

    const farmerNote = await prisma.notification.findFirst({
      where: { userId: farmerC.id, title: 'Listing taken down' },
    });
    expect(farmerNote.message).toBe(
      'Your Wheat listing was taken down by an administrator. Reason: Duplicate listing',
    );

    const missing = await request(app)
      .post('/api/v1/admin/harvests/not-real/take-down')
      .set(auth(admin))
      .send({ reason: 'x' });
    expect(missing.status).toBe(404);
  });

  it('recommends a crop with the rules engine and stores history', async () => {
    const wheatInput = {
      nitrogen: 80,
      phosphorus: 60,
      potassium: 40,
      ph: 7,
      temperature: 20,
      humidity: 60,
      rainfall: 100,
      soilType: 'Loam',
      water: 'Medium',
      season: 'Rabi (Oct-Mar)',
    };

    const res = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerA))
      .send(wheatInput);

    expect(res.status).toBe(201);
    expect(res.body.engine.isTrainedModel).toBe(false);
    expect(res.body.recommended.crop).toBe('Wheat');
    expect(res.body.recommended.score).toBeGreaterThan(50);
    expect(res.body.alternatives).toHaveLength(3);
    expect(res.body.id).toBeTruthy();

    const history = await request(app)
      .get('/api/v1/recommendations/mine')
      .set(auth(farmerA));

    expect(history.status).toBe(200);
    expect(history.body.total).toBe(1);
    expect(history.body.items[0].recommended.crop).toBe('Wheat');
    expect(history.body.items[0].engine).toBe('rules');

    // Adha-adhoora soil input 422.
    const partial = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerA))
      .send({ nitrogen: 80, temperature: 20, humidity: 60, rainfall: 100 });

    expect(partial.status).toBe(422);
    expect(partial.body.error.fields).toHaveProperty('phosphorus');
    expect(partial.body.error.fields).toHaveProperty('ph');

    // ML limits se bahar 422; sirf farmer 403.
    const outOfRange = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(farmerA))
      .send({ ...wheatInput, temperature: 100 });

    expect(outOfRange.status).toBe(422);
    expect(outOfRange.body.error.fields.temperature).toBe(
      'Temperature must be between -5 and 50',
    );

    const buyerTry = await request(app)
      .post('/api/v1/recommendations')
      .set(auth(buyer))
      .send(wheatInput);
    expect(buyerTry.status).toBe(403);
  });

  it('hides a suspended farmer from shared logistics', async () => {
    await prisma.user.update({ where: { id: farmerB.id }, data: { active: false } });

    const plans = await request(app)
      .get('/api/v1/shared-logistics/plans')
      .set(auth(farmerA));

    // Ab sirf farmer A bacha — 2 participants nahi, is liye koi plan nahi.
    expect(plans.status).toBe(200);
    expect(plans.body.total).toBe(0);
  });
});
