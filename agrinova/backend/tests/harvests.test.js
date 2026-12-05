// Phase 3 ke tests: image upload (EXIF strip), harvest CRUD + publish,
// availability aur marketplace list/detail/stats.
//
// Asli MySQL (test database) par chalte hain; database na mile to skip.

import { execSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

import request from 'supertest';
import sharp from 'sharp';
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
    'Skipping Phase 3 tests: test database se connection nahi bana. ' +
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

async function register(role, email) {
  const res = await request(app)
    .post(`/api/v1/auth/register/${role}`)
    .send({ fullName: 'Harvest Farmer', email, password: PASSWORD, district: 'Sahiwal' });

  expect(res.status).toBe(201);
  return { token: res.body.accessToken, id: res.body.user.id };
}

function makeJpegWithExif() {
  return sharp({
    create: { width: 40, height: 30, channels: 3, background: { r: 12, g: 120, b: 60 } },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
}

const sampleHarvest = {
  crop: 'Wheat',
  quantity: 100,
  unit: 'maund',
  pricePerUnit: 3900,
  harvestDate: '2026-11-20',
  province: 'Punjab',
  district: 'Sahiwal',
  village: 'Harappa',
  grade: 'A',
  description: 'Clean wheat, ready for pickup.',
};

describe.skipIf(!dbUp)('Phase 3: uploads, harvests and marketplace', () => {
  let farmer;
  let otherFarmer;
  let photoUrl = '';

  beforeAll(async () => {
    execSync('npx prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: env.databaseUrl, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    await resetDatabase();
    await mkdir(resolve(env.UPLOAD_DIR, 'images'), { recursive: true });

    farmer = await register('farmer', 'harvests@test.local');
    otherFarmer = await register('farmer', 'other.farmer@test.local');
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('uploads an image, converts it to WebP and removes EXIF', async () => {
    const res = await request(app)
      .post('/api/v1/uploads/images')
      .set('Authorization', `Bearer ${farmer.token}`)
      .attach('image', await makeJpegWithExif(), { filename: 'field.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/images\/.+\.webp$/);
    // EXIF orientation 6 = 90° ghooma hua; rotate() ne photo seedhi kar di,
    // is liye chaurai aur lambai badal gaye.
    expect([res.body.width, res.body.height]).toEqual([30, 40]);

    photoUrl = res.body.url;

    const filePath = resolve(env.UPLOAD_DIR, 'images', photoUrl.split('/').pop());
    const meta = await sharp(filePath).metadata();

    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it('rejects a file that is not an image and requires login', async () => {
    const anonymous = await request(app)
      .post('/api/v1/uploads/images')
      .attach('image', Buffer.from('not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(anonymous.status).toBe(401);

    const wrongType = await request(app)
      .post('/api/v1/uploads/images')
      .set('Authorization', `Bearer ${farmer.token}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(wrongType.status).toBe(422);
  });

  it('creates a draft harvest that the public marketplace cannot see', async () => {
    const created = await request(app)
      .post('/api/v1/harvests')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ ...sampleHarvest, photos: [photoUrl] });

    expect(created.status).toBe(201);
    expect(created.body.listingStatus).toBe('draft');
    expect(created.body.quantityKg).toBe(4000);
    expect(created.body.pricePerKg).toBeCloseTo(97.5, 5);
    expect(created.body.photos).toEqual([photoUrl]);

    const list = await request(app).get('/api/v1/marketplace/listings');
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(0);

    const detail = await request(app).get(`/api/v1/marketplace/listings/${created.body.id}`);
    expect(detail.status).toBe(404);
  });

  it('validates the harvest form and refuses unknown fields', async () => {
    const bad = await request(app)
      .post('/api/v1/harvests')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ crop: 'Wheat', quantity: 0, unit: 'bag', pricePerUnit: -5, harvestDate: 'tomorrow' });

    expect(bad.status).toBe(422);
    expect(bad.body.error.fields.quantity).toBeTruthy();
    expect(bad.body.error.fields.unit).toBeTruthy();

    const sneaky = await request(app)
      .post('/api/v1/harvests')
      .set('Authorization', `Bearer ${farmer.token}`)
      .send({ ...sampleHarvest, listingStatus: 'published' });

    expect(sneaky.status).toBe(422);
    expect(sneaky.body.error.fields.listingStatus).toBeTruthy();
  });

  it('publishes a harvest so it appears in the marketplace with filters', async () => {
    const mine = await request(app)
      .get('/api/v1/harvests/mine')
      .set('Authorization', `Bearer ${farmer.token}`);

    expect(mine.status).toBe(200);
    expect(mine.body.total).toBe(1);

    const id = mine.body.items[0].id;
    const published = await request(app)
      .post(`/api/v1/harvests/${id}/publish`)
      .set('Authorization', `Bearer ${farmer.token}`);

    expect(published.status).toBe(200);
    expect(published.body.listingStatus).toBe('published');

    const list = await request(app)
      .get('/api/v1/marketplace/listings')
      .query({ crop: 'Wheat', district: 'Sahiwal', sort: 'priceAsc' });

    expect(list.body.total).toBe(1);
    expect(list.body.items[0].crop).toBe('Wheat');
    expect(list.body.items[0].farmerName).toBe('Harvest Farmer');
    expect(list.body.items[0].photos).toEqual([photoUrl]);
    expect(list.body.page).toBe(1);

    const noMatch = await request(app)
      .get('/api/v1/marketplace/listings')
      .query({ crop: 'Rice' });

    expect(noMatch.body.total).toBe(0);

    const search = await request(app)
      .get('/api/v1/marketplace/listings')
      .query({ q: 'harappa' });

    expect(search.body.total).toBe(1);
  });

  it('hides the phone number from guests and shows it to the owner', async () => {
    const id = (await prisma.harvest.findFirst()).id;

    const guest = await request(app).get(`/api/v1/marketplace/listings/${id}`);
    expect(guest.status).toBe(200);
    expect(guest.body.farmer.fullName).toBe('Harvest (sign in to contact)');
    expect(guest.body.farmer.phone).toBeNull();

    const owner = await request(app)
      .get(`/api/v1/marketplace/listings/${id}`)
      .set('Authorization', `Bearer ${farmer.token}`);

    expect(owner.status).toBe(200);
    expect(owner.body.farmer.fullName).toBe('Harvest Farmer');
  });

  it('keeps other farmers out with a 404', async () => {
    const id = (await prisma.harvest.findFirst()).id;

    const patch = await request(app)
      .patch(`/api/v1/harvests/${id}`)
      .set('Authorization', `Bearer ${otherFarmer.token}`)
      .send({ pricePerUnit: 100 });

    expect(patch.status).toBe(404);

    const remove = await request(app)
      .delete(`/api/v1/harvests/${id}`)
      .set('Authorization', `Bearer ${otherFarmer.token}`);

    expect(remove.status).toBe(404);
  });

  it('follows availability transitions and sold vanishes from the marketplace', async () => {
    const id = (await prisma.harvest.findFirst()).id;
    const auth = { Authorization: `Bearer ${farmer.token}` };

    const reserved = await request(app)
      .patch(`/api/v1/harvests/${id}/availability`)
      .set(auth)
      .send({ availability: 'reserved' });

    expect(reserved.status).toBe(200);
    expect(reserved.body.availability).toBe('reserved');

    const back = await request(app)
      .patch(`/api/v1/harvests/${id}/availability`)
      .set(auth)
      .send({ availability: 'available' });

    expect(back.status).toBe(200);

    const sold = await request(app)
      .patch(`/api/v1/harvests/${id}/availability`)
      .set(auth)
      .send({ availability: 'sold' });

    expect(sold.status).toBe(200);
    expect(sold.body.listingStatus).toBe('sold');

    const noWayBack = await request(app)
      .patch(`/api/v1/harvests/${id}/availability`)
      .set(auth)
      .send({ availability: 'available' });

    expect(noWayBack.status).toBe(409);

    const list = await request(app).get('/api/v1/marketplace/listings');
    expect(list.body.total).toBe(0);

    const unpublish = await request(app).post(`/api/v1/harvests/${id}/unpublish`).set(auth);
    expect(unpublish.status).toBe(409);

    const stats = await request(app).get('/api/v1/marketplace/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.listings).toBe(0);
  });

  it('deletes the owner harvest and its photos', async () => {
    const id = (await prisma.harvest.findFirst()).id;

    const removed = await request(app)
      .delete(`/api/v1/harvests/${id}`)
      .set('Authorization', `Bearer ${farmer.token}`);

    expect(removed.status).toBe(204);
    expect(await prisma.harvest.count()).toBe(0);
    expect(await prisma.image.count()).toBe(0);
  });
});
