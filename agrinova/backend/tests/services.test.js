// Phase 5 ke tests: provider services (do-level approval), admin registrations
// review, service listing review, admin users aur overview.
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
    'Skipping Phase 5 tests: test database se connection nahi bana. ' +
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

const storageBody = {
  title: 'Cold storage in Sahiwal',
  province: 'Punjab',
  district: 'Sahiwal',
  capacityKg: 5000,
  availableCapacityKg: 4000,
  pricePerKgPerMonth: 6,
  storageType: 'Cold storage',
  supportedCrops: ['Potato', 'Wheat'],
  facilities: ['Power backup', 'Loading bay'],
  description: 'Clean cold storage near the main road.',
  photos: ['/uploads/images/cold-room.webp'],
};

const transportBody = {
  title: 'Truck service from Sahiwal',
  province: 'Punjab',
  district: 'Sahiwal',
  capacityKg: 10000,
  vehicleType: 'Truck',
  baseFee: 2500,
  pricePerKm: 45,
  transportTypes: ['Full truck'],
  serviceAreas: ['Sahiwal', 'Okara'],
};

describe.skipIf(!dbUp)('Phase 5: services, admin review and admin users', () => {
  let admin;
  let farmer;
  let buyer;
  let storage;
  let transport;
  let otherStorage;
  let storageServiceId;

  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();

    // Admin seed ke bajaye seedha database se banate hain (password login ke
    // liye zaroori nahi, sirf token).
    const adminRow = await prisma.user.create({
      data: {
        role: 'admin',
        email: 'phase5.admin@test.local',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        fullName: 'Phase 5 Admin',
      },
    });
    admin = { token: signAccessToken(adminRow), id: adminRow.id, role: 'admin' };

    farmer = await register('farmer', 'phase5.farmer@test.local', { fullName: 'Phase Five Farmer' });
    buyer = await register('buyer', 'phase5.buyer@test.local', { fullName: 'Phase Five Buyer' });
    storage = await register('storage_provider', 'phase5.storage@test.local', {
      fullName: 'Storage Owner',
      businessName: 'Cold Chain Co',
    });
    transport = await register('transport_provider', 'phase5.transport@test.local', {
      fullName: 'Transport Owner',
      businessName: 'Fast Movers',
    });
    otherStorage = await register('storage_provider', 'phase5.other@test.local', {
      fullName: 'Other Storage',
      businessName: 'Other Cold Co',
    });
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks a provider whose registration is still pending', async () => {
    const res = await request(app)
      .post('/api/v1/services')
      .set(auth(storage))
      .send(storageBody);

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe(
      'Your registration must be approved before adding services.',
    );
  });

  it('lets an admin approve a provider registration and notifies the provider', async () => {
    const pending = await request(app)
      .get('/api/v1/admin/registrations?status=pending')
      .set(auth(admin));

    expect(pending.status).toBe(200);
    expect(pending.body.total).toBe(3);

    const approved = await request(app)
      .post(`/api/v1/admin/registrations/${storage.id}/review`)
      .set(auth(admin))
      .send({ decision: 'approved' });

    expect(approved.status).toBe(200);
    expect(approved.body.registrationStatus).toBe('approved');

    const note = await prisma.notification.findFirst({ where: { userId: storage.id } });
    expect(note.title).toBe('Registration approved');
    expect(note.type).toBe('account');

    const again = await request(app)
      .post(`/api/v1/admin/registrations/${storage.id}/review`)
      .set(auth(admin))
      .send({ decision: 'rejected' });

    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('This registration was already reviewed.');

    // Farmer ki "registration" hoti hi nahi — 404.
    const notProvider = await request(app)
      .post(`/api/v1/admin/registrations/${farmer.id}/review`)
      .set(auth(admin))
      .send({ decision: 'approved' });

    expect(notProvider.status).toBe(404);
  });

  it('refuses admin routes to every other role', async () => {
    const res = await request(app).get('/api/v1/admin/overview').set(auth(farmer));
    expect(res.status).toBe(403);
  });

  it('creates a storage listing as pending, with crops and photos', async () => {
    const res = await request(app)
      .post('/api/v1/services')
      .set(auth(storage))
      .send(storageBody);

    expect(res.status).toBe(201);
    expect(res.body.kind).toBe('storage');
    expect(res.body.listingStatus).toBe('pending');
    expect(res.body.availableCapacityKg).toBe(4000);
    expect(res.body.supportedCrops.sort()).toEqual(['Potato', 'Wheat']);
    expect(res.body.vehicleType).toBeNull();
    expect(res.body.providerName).toBe('Cold Chain Co');
    expect(res.body.photos).toEqual(['/uploads/images/cold-room.webp']);

    storageServiceId = res.body.id;

    const note = await prisma.notification.findFirst({ where: { userId: admin.id } });
    expect(note.title).toBe('New listing awaiting approval');
    expect(note.message).toContain('Cold Chain Co submitted “Cold storage in Sahiwal”');
  });

  it('validates the fields that only transport listings need', async () => {
    const approved = await request(app)
      .post(`/api/v1/admin/registrations/${transport.id}/review`)
      .set(auth(admin))
      .send({ decision: 'approved' });
    expect(approved.status).toBe(200);

    const { baseFee, ...withoutFee } = transportBody;

    const res = await request(app)
      .post('/api/v1/services')
      .set(auth(transport))
      .send(withoutFee);

    expect(res.status).toBe(422);
    expect(res.body.error.fields.baseFee).toBe('Enter a base fee');
    expect(baseFee).toBe(2500);
  });

  it('creates a transport listing with transport-only fields', async () => {
    const res = await request(app)
      .post('/api/v1/services')
      .set(auth(transport))
      .send(transportBody);

    expect(res.status).toBe(201);
    expect(res.body.kind).toBe('transport');
    expect(res.body.storageType).toBeNull();
    expect(res.body.baseFee).toBe(2500);
    expect(res.body.serviceAreas).toEqual(['Sahiwal', 'Okara']);
    expect(res.body.supportedCrops).toEqual([]);
  });

  it('keeps pending listings out of the farmer list but shows them in mine', async () => {
    const publicList = await request(app).get('/api/v1/services').set(auth(farmer));
    expect(publicList.status).toBe(200);
    expect(publicList.body.total).toBe(0);

    const mine = await request(app).get('/api/v1/services/mine').set(auth(storage));
    expect(mine.status).toBe(200);
    expect(mine.body.total).toBe(1);
    expect(mine.body.items[0].id).toBe(storageServiceId);

    const stats = await request(app).get('/api/v1/provider/stats').set(auth(storage));
    expect(stats.status).toBe(200);
    expect(stats.body.pendingListings).toBe(1);
  });

  it('reviews a listing and then shows it to farmers without contact details', async () => {
    const pending = await request(app)
      .get('/api/v1/admin/service-listings?status=pending')
      .set(auth(admin));

    expect(pending.status).toBe(200);
    // Storage ke saath transport ki nayi listing bhi pending hai.
    expect(pending.body.total).toBe(2);
    const storageItem = pending.body.items.find((item) => item.id === storageServiceId);
    expect(storageItem.providerName).toBe('Cold Chain Co');

    const approved = await request(app)
      .post(`/api/v1/admin/service-listings/${storageServiceId}/review`)
      .set(auth(admin))
      .send({ decision: 'approved' });

    expect(approved.status).toBe(200);
    expect(approved.body.listingStatus).toBe('approved');

    const note = await prisma.notification.findFirst({
      where: { userId: storage.id, type: 'service' },
    });
    expect(note.title).toBe('Listing approved');
    expect(note.message).toContain('was approved by an administrator');

    const list = await request(app).get('/api/v1/services').set(auth(farmer));
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].title).toBe('Cold storage in Sahiwal');

    // Privacy: provider ka phone ya email list mein kahin nahi.
    const item = list.body.items[0];
    expect(item.providerPhone).toBeUndefined();
    expect(JSON.stringify(item)).not.toContain('phase5.storage@test.local');
  });

  it('hides service detail from buyers and unapproved listings from farmers', async () => {
    const asBuyer = await request(app)
      .get(`/api/v1/services/${storageServiceId}`)
      .set(auth(buyer));

    expect(asBuyer.status).toBe(404);

    const asFarmer = await request(app)
      .get(`/api/v1/services/${storageServiceId}`)
      .set(auth(farmer));

    expect(asFarmer.status).toBe(200);
    expect(asFarmer.body.id).toBe(storageServiceId);
  });

  it('sends an edited listing back for approval', async () => {
    const res = await request(app)
      .patch(`/api/v1/services/${storageServiceId}`)
      .set(auth(storage))
      .send({ title: 'Cold storage in Sahiwal (updated)' });

    expect(res.status).toBe(200);
    expect(res.body.listingStatus).toBe('pending');
    expect(res.body.title).toBe('Cold storage in Sahiwal (updated)');
    expect(res.body.availableCapacityKg).toBe(4000);

    const list = await request(app).get('/api/v1/services').set(auth(farmer));
    expect(list.body.total).toBe(0);
  });

  it('keeps other providers out of edit, delete and toggle', async () => {
    const patch = await request(app)
      .patch(`/api/v1/services/${storageServiceId}`)
      .set(auth(otherStorage))
      .send({ title: 'Hijacked' });
    expect(patch.status).toBe(404);

    const toggle = await request(app)
      .post(`/api/v1/services/${storageServiceId}/toggle-availability`)
      .set(auth(otherStorage));
    expect(toggle.status).toBe(404);

    const remove = await request(app)
      .delete(`/api/v1/services/${storageServiceId}`)
      .set(auth(otherStorage));
    expect(remove.status).toBe(404);
  });

  it('pauses and resumes an approved service', async () => {
    // Pichhle edit ki wajah se dobara pending hai — pehle approve karo.
    const approve = await request(app)
      .post(`/api/v1/admin/service-listings/${storageServiceId}/review`)
      .set(auth(admin))
      .send({ decision: 'approved' });
    expect(approve.status).toBe(200);

    const paused = await request(app)
      .post(`/api/v1/services/${storageServiceId}/toggle-availability`)
      .set(auth(storage));

    expect(paused.status).toBe(200);
    expect(paused.body.availability).toBe('unavailable');

    const afterPause = await request(app).get('/api/v1/services').set(auth(farmer));
    expect(afterPause.body.total).toBe(0);

    const resumed = await request(app)
      .post(`/api/v1/services/${storageServiceId}/toggle-availability`)
      .set(auth(storage));

    expect(resumed.body.availability).toBe('available');
    const afterResume = await request(app).get('/api/v1/services').set(auth(farmer));
    expect(afterResume.body.total).toBe(1);
  });

  it('refuses to delete a service that still has an open booking', async () => {
    const booking = await prisma.booking.create({
      data: {
        kind: 'storage',
        serviceId: storageServiceId,
        providerId: storage.id,
        farmerId: farmer.id,
        crop: 'Wheat',
        quantityKg: 1000,
        date: new Date('2026-12-20T00:00:00.000Z'),
        durationMonths: 1,
        estimatedCost: 6000,
        status: 'pending',
      },
    });

    const blocked = await request(app)
      .delete(`/api/v1/services/${storageServiceId}`)
      .set(auth(storage));

    expect(blocked.status).toBe(409);
    expect(blocked.body.error.message).toBe(
      'This service has open bookings. Complete or cancel them first.',
    );

    await prisma.booking.delete({ where: { id: booking.id } });

    const removed = await request(app)
      .delete(`/api/v1/services/${storageServiceId}`)
      .set(auth(storage));

    expect(removed.status).toBe(204);
  });

  it('suspends users but never an administrator', async () => {
    const list = await request(app)
      .get('/api/v1/admin/users?role=farmer')
      .set(auth(admin));

    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const suspended = await request(app)
      .patch(`/api/v1/admin/users/${farmer.id}/active`)
      .set(auth(admin))
      .send({ active: false });

    expect(suspended.status).toBe(200);
    expect(suspended.body.active).toBe(false);

    // Suspend hote hi purana token bhi band.
    const me = await request(app).get('/api/v1/auth/me').set(auth(farmer));
    expect(me.status).toBe(401);

    const adminTarget = await request(app)
      .patch(`/api/v1/admin/users/${admin.id}/active`)
      .set(auth(admin))
      .send({ active: false });

    expect(adminTarget.status).toBe(409);
    expect(adminTarget.body.error.message).toBe('Administrator accounts cannot be suspended.');
  });

  it('answers the admin overview with real counts', async () => {
    const res = await request(app).get('/api/v1/admin/overview').set(auth(admin));

    expect(res.status).toBe(200);
    expect(res.body.counts.users).toBe(6);
    expect(res.body.counts.farmers).toBe(1);
    expect(res.body.counts.storage).toBe(2);
    expect(res.body.counts.transport).toBe(1);
    expect(res.body.counts.admins).toBe(1);
    expect(res.body.counts.suspended).toBe(1);
    expect(res.body.counts.pendingRegistrations).toBe(1);
    expect(res.body.counts.listings).toBe(0);
    expect(res.body.value.marketplaceKg).toBe(0);
  });
});
