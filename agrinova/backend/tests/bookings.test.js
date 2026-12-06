// Phase 6 ke tests: booking estimate, booking banana (server ka cost), accept
// par capacity ghatna, complete/cancel par wapas aana, purani date par 422, aur
// sab se ahem — 10 parallel accepts mein capacity kabhi manfi na ho.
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
    'Skipping Phase 6 tests: test database se connection nahi bana. ' +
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

// Karachi ke hisaab se aaj — test kal bhi chal jaye, is liye offset se.
const dayFromToday = (offset) =>
  new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const storageBody = {
  title: 'Booking cold storage',
  province: 'Punjab',
  district: 'Sahiwal',
  capacityKg: 5000,
  availableCapacityKg: 1000,
  pricePerKgPerMonth: 6,
  storageType: 'Cold storage',
  supportedCrops: ['Potato', 'Wheat'],
};

const transportBody = {
  title: 'Booking truck service',
  province: 'Punjab',
  district: 'Sahiwal',
  capacityKg: 10000,
  vehicleType: 'Truck',
  baseFee: 2500,
  pricePerKm: 45,
  transportTypes: ['Full truck'],
  serviceAreas: ['Sahiwal', 'Okara'],
};

const bookingBody = (serviceId, extra = {}) => ({
  serviceId,
  crop: 'Wheat',
  quantityKg: 500,
  date: dayFromToday(20),
  durationMonths: 3,
  ...extra,
});

describe.skipIf(!dbUp)('Phase 6: bookings and storage capacity', () => {
  let admin;
  let farmer;
  let storage;
  let transport;
  let otherStorage;
  let otherFarmer;
  let storageServiceId;
  let transportServiceId;
  let bookingA;

  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();

    const adminRow = await prisma.user.create({
      data: {
        role: 'admin',
        email: 'phase6.admin@test.local',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        fullName: 'Phase 6 Admin',
      },
    });
    admin = { token: signAccessToken(adminRow), id: adminRow.id, role: 'admin' };

    farmer = await register('farmer', 'phase6.farmer@test.local', {
      fullName: 'Phase Six Farmer',
    });
    otherFarmer = await register('farmer', 'phase6.other.farmer@test.local', {
      fullName: 'Other Farmer',
    });
    storage = await register('storage_provider', 'phase6.storage@test.local', {
      fullName: 'Storage Owner',
      businessName: 'Cold Chain Co',
    });
    otherStorage = await register('storage_provider', 'phase6.storage2@test.local', {
      fullName: 'Second Storage Owner',
      businessName: 'Other Cold Co',
    });
    transport = await register('transport_provider', 'phase6.transport@test.local', {
      fullName: 'Transport Owner',
      businessName: 'Fast Movers',
    });

    // Registrations approve karo, phir listings.
    for (const provider of [storage, otherStorage, transport]) {
      const res = await request(app)
        .post(`/api/v1/admin/registrations/${provider.id}/review`)
        .set(auth(admin))
        .send({ decision: 'approved' });
      expect(res.status).toBe(200);
    }

    const storageRes = await request(app)
      .post('/api/v1/services')
      .set(auth(storage))
      .send(storageBody);
    expect(storageRes.status).toBe(201);
    storageServiceId = storageRes.body.id;

    const transportRes = await request(app)
      .post('/api/v1/services')
      .set(auth(transport))
      .send(transportBody);
    expect(transportRes.status).toBe(201);
    transportServiceId = transportRes.body.id;

    await prisma.service.update({
      where: { id: storageServiceId },
      data: { listingStatus: 'approved' },
    });
    await prisma.service.update({
      where: { id: transportServiceId },
      data: { listingStatus: 'approved' },
    });
  }, 180_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const capacityOf = async (id) =>
    Number((await prisma.service.findUnique({ where: { id } })).availableCapacityKg);

  it('estimates storage and transport cost on the server', async () => {
    const storageRes = await request(app)
      .get('/api/v1/bookings/estimate')
      .query({ serviceId: storageServiceId, quantityKg: 500, durationMonths: 3 })
      .set(auth(farmer));

    expect(storageRes.status).toBe(200);
    expect(storageRes.body.kind).toBe('storage');
    expect(storageRes.body.estimatedCost).toBe(9000);

    const transportRes = await request(app)
      .get('/api/v1/bookings/estimate')
      .query({ serviceId: transportServiceId, quantityKg: 800, distanceKm: 120 })
      .set(auth(farmer));

    expect(transportRes.status).toBe(200);
    expect(transportRes.body.kind).toBe('transport');
    // 2500 + 45 x 120
    expect(transportRes.body.estimatedCost).toBe(7900);

    // Paused service ka estimate nahi milta.
    await prisma.service.update({
      where: { id: storageServiceId },
      data: { availability: 'unavailable' },
    });

    const paused = await request(app)
      .get('/api/v1/bookings/estimate')
      .query({ serviceId: storageServiceId, quantityKg: 10, durationMonths: 1 })
      .set(auth(farmer));

    expect(paused.status).toBe(404);

    await prisma.service.update({
      where: { id: storageServiceId },
      data: { availability: 'available' },
    });
  });

  it('creates a storage booking with the server cost and notifies both sides', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId));

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.kind).toBe('storage');
    expect(res.body.serviceTitle).toBe('Booking cold storage');
    expect(res.body.providerName).toBe('Cold Chain Co');
    expect(res.body.estimatedCost).toBe(9000);
    expect(res.body.durationMonths).toBe(3);
    expect(res.body.farmerPhone).toBeNull();
    expect(res.body.providerPhone).toBeNull();

    bookingA = res.body;

    const providerNote = await prisma.notification.findFirst({
      where: { userId: storage.id, type: 'booking' },
    });
    expect(providerNote.title).toBe('New booking request');
    expect(providerNote.message).toContain('requested Wheat storage — PKR 9,000');

    const farmerNote = await prisma.notification.findFirst({
      where: { userId: farmer.id, title: 'Booking request sent' },
    });
    expect(farmerNote.message).toContain('waiting for the provider');
  });

  it('rejects a client-supplied cost, old dates, wrong crops and too much quantity', async () => {
    // estimatedCost client se kabhi accept nahi (strict schema).
    const withCost = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { estimatedCost: 1 }));

    expect(withCost.status).toBe(422);
    expect(withCost.body.error.fields).toHaveProperty('estimatedCost');

    const oldDate = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { date: '2020-01-01' }));

    expect(oldDate.status).toBe(422);
    expect(oldDate.body.error.fields.date).toBe('Choose today or a future date');

    const noDuration = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { durationMonths: undefined }));

    expect(noDuration.status).toBe(422);
    expect(noDuration.body.error.fields.durationMonths).toBe('Choose at least one month');

    const wrongCrop = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { crop: 'Rice' }));

    expect(wrongCrop.status).toBe(422);
    expect(wrongCrop.body.error.fields.crop).toBe('This store does not accept Rice');

    const tooMuch = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { quantityKg: 5000 }));

    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.error.fields.quantityKg).toBe('Only 1,000 kg is free');

    const wrongRole = await request(app)
      .post('/api/v1/bookings')
      .set(auth(storage))
      .send(bookingBody(storageServiceId));

    expect(wrongRole.status).toBe(403);
  });

  it('stops an identical double submit with 409', async () => {
    const again = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId));

    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe(
      'You already have an identical pending booking request.',
    );
  });

  it('shows each side only its own bookings', async () => {
    const farmers = await request(app).get('/api/v1/bookings/mine').set(auth(farmer));
    expect(farmers.status).toBe(200);
    expect(farmers.body.total).toBe(1);
    expect(farmers.body.items[0].id).toBe(bookingA.id);

    const providers = await request(app).get('/api/v1/bookings/mine').set(auth(storage));
    expect(providers.body.total).toBe(1);
    expect(providers.body.items[0].farmerName).toBe('Phase Six Farmer');

    const stranger = await request(app)
      .get('/api/v1/bookings/mine')
      .set(auth(otherFarmer));
    expect(stranger.body.total).toBe(0);
  });

  it('keeps other providers out, needs a reject note, and fills phones on accept', async () => {
    const stranger = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/respond`)
      .set(auth(otherStorage))
      .send({ status: 'accepted' });

    expect(stranger.status).toBe(404);

    const wrongRole = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/respond`)
      .set(auth(farmer))
      .send({ status: 'accepted' });

    expect(wrongRole.status).toBe(403);

    const noNote = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/respond`)
      .set(auth(storage))
      .send({ status: 'rejected' });

    expect(noNote.status).toBe(422);
    expect(noNote.body.error.fields.note).toBe(
      'Please give the farmer a reason for rejecting.',
    );

    // Ab asli accept — capacity 1000 se 500.
    const accepted = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/respond`)
      .set(auth(storage))
      .send({ status: 'accepted' });

    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe('accepted');
    expect(accepted.body.farmerPhone).toBe('0300-1234567');
    expect(accepted.body.providerPhone).toBe('0300-1234567');
    expect(await capacityOf(storageServiceId)).toBe(500);

    const farmerNote = await prisma.notification.findFirst({
      where: { userId: farmer.id, title: 'Booking accepted' },
    });
    expect(farmerNote.message).toContain('Cold Chain Co accepted your storage booking for Wheat.');

    const twice = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/respond`)
      .set(auth(storage))
      .send({ status: 'rejected', note: 'Too late' });

    expect(twice.status).toBe(409);
    expect(twice.body.error.message).toBe('This request was already handled.');
  });

  it('returns capacity on completion, never above total capacity', async () => {
    const completed = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/complete`)
      .set(auth(storage));

    expect(completed.status).toBe(200);
    expect(completed.body.status).toBe('completed');
    expect(await capacityOf(storageServiceId)).toBe(1000);

    const farmerNote = await prisma.notification.findFirst({
      where: { userId: farmer.id, title: 'Booking completed' },
    });
    expect(farmerNote.message).toBe(
      'Booking cold storage marked your booking as completed.',
    );

    const again = await request(app)
      .post(`/api/v1/bookings/${bookingA.id}/complete`)
      .set(auth(storage));

    expect(again.status).toBe(409);
  });

  it('returns capacity when an accepted booking is cancelled by the farmer', async () => {
    const created = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send(bookingBody(storageServiceId, { quantityKg: 300, date: dayFromToday(25) }));

    expect(created.status).toBe(201);

    const accepted = await request(app)
      .post(`/api/v1/bookings/${created.body.id}/respond`)
      .set(auth(storage))
      .send({ status: 'accepted' });

    expect(accepted.status).toBe(200);
    expect(await capacityOf(storageServiceId)).toBe(700);

    const stranger = await request(app)
      .post(`/api/v1/bookings/${created.body.id}/cancel`)
      .set(auth(otherFarmer));

    expect(stranger.status).toBe(404);

    const cancelled = await request(app)
      .post(`/api/v1/bookings/${created.body.id}/cancel`)
      .set(auth(farmer));

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
    expect(await capacityOf(storageServiceId)).toBe(1000);

    const providerNote = await prisma.notification.findFirst({
      where: { userId: storage.id, title: 'Booking cancelled' },
    });
    expect(providerNote.message).toContain('cancelled the storage booking for Wheat');

    const again = await request(app)
      .post(`/api/v1/bookings/${created.body.id}/cancel`)
      .set(auth(farmer));

    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('This booking cannot be cancelled now.');
  });

  it('takes a transport booking without touching storage capacity', async () => {
    const capacityBefore = await capacityOf(storageServiceId);

    const res = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send({
        serviceId: transportServiceId,
        crop: 'Wheat',
        quantityKg: 800,
        date: dayFromToday(10),
        pickupLocation: 'Sahiwal',
        destination: 'Lahore',
        distanceKm: 120,
      });

    expect(res.status).toBe(201);
    expect(res.body.kind).toBe('transport');
    expect(res.body.estimatedCost).toBe(7900);
    expect(res.body.durationMonths).toBeNull();
    expect(res.body.pickupLocation).toBe('Sahiwal');

    const accepted = await request(app)
      .post(`/api/v1/bookings/${res.body.id}/respond`)
      .set(auth(transport))
      .send({ status: 'accepted' });

    expect(accepted.status).toBe(200);
    expect(await capacityOf(storageServiceId)).toBe(capacityBefore);

    const completed = await request(app)
      .post(`/api/v1/bookings/${res.body.id}/complete`)
      .set(auth(transport));

    expect(completed.status).toBe(200);
    expect(await capacityOf(storageServiceId)).toBe(capacityBefore);

    const missingDistance = await request(app)
      .post('/api/v1/bookings')
      .set(auth(farmer))
      .send({
        serviceId: transportServiceId,
        crop: 'Wheat',
        quantityKg: 100,
        date: dayFromToday(11),
        pickupLocation: 'Sahiwal',
        destination: 'Lahore',
      });

    expect(missingDistance.status).toBe(422);
    expect(missingDistance.body.error.fields.distanceKm).toBe('Enter the distance in km');
  });

  it('never lets capacity go negative when 10 accepts race for 3 slots', async () => {
    // 300 kg free, har booking 100 kg — sirf 3 accept ho sakti hain.
    await prisma.service.update({
      where: { id: storageServiceId },
      data: { availableCapacityKg: 300 },
    });

    const farmers = [];
    for (let index = 0; index < 10; index += 1) {
      const row = await prisma.user.create({
        data: {
          role: 'farmer',
          email: `phase6.race${index}@test.local`,
          passwordHash: await bcrypt.hash(PASSWORD, 4),
          fullName: `Race Farmer ${index}`,
          phone: '0300-9999999',
          district: 'Sahiwal',
        },
      });
      farmers.push({ token: signAccessToken(row), id: row.id });
    }

    const bookings = [];
    for (let index = 0; index < farmers.length; index += 1) {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set(auth(farmers[index]))
        .send(
          bookingBody(storageServiceId, {
            quantityKg: 100,
            durationMonths: 1,
            date: dayFromToday(30 + index),
          }),
        );

      expect(res.status).toBe(201);
      bookings.push(res.body.id);
    }

    // Sab accepts bilkul ek saath.
    const results = await Promise.all(
      bookings.map((id) =>
        request(app)
          .post(`/api/v1/bookings/${id}/respond`)
          .set(auth(storage))
          .send({ status: 'accepted' }),
      ),
    );

    const accepted = results.filter((res) => res.status === 200);
    const conflicts = results.filter((res) => res.status === 409);

    expect(accepted).toHaveLength(3);
    expect(conflicts).toHaveLength(7);
    for (const res of conflicts) {
      expect(res.body.error.message).toBe(
        'Not enough free capacity for this booking any more.',
      );
    }

    const finalCapacity = await capacityOf(storageServiceId);
    expect(finalCapacity).toBe(0);
    expect(finalCapacity).toBeGreaterThanOrEqual(0);

    const acceptedRows = await prisma.booking.count({
      where: { serviceId: storageServiceId, status: 'accepted' },
    });
    expect(acceptedRows).toBe(3);
  }, 120_000);
});
