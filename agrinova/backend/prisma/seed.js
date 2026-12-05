// Seed script — database ko shuru wale data se bharta hai.
//
// 1. `districts` hamesha (province + coordinates).
// 2. Pehla admin, `.env` ke ADMIN_EMAIL / ADMIN_PASSWORD se (koi password
//    code mein hard-coded nahi).
// 3. Demo accounts aur sample listings sirf development mein
//    (`*@agrinova.demo`, password `.env` ke DEMO_PASSWORD se). Production
//    mein demo data kabhi nahi jata.
//
// Idempotent hai: har record `id` (ya unique field) par upsert hota hai, is liye
// jitni baar chalao duplicate nahi banta. Demo data frontend ki
// `src/data/seed.js` se aata hai, taake dono jagah wahi misalein rahen.
//
// Chalane ka tareeqa:  npm run db:seed

import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';

import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { DISTRICTS } from './data/districts.js';
import {
  seedActivities,
  seedBookings,
  seedHarvests,
  seedInquiries,
  seedNotifications,
  seedRecommendations,
  seedReports,
  seedServices,
  seedUsers,
} from '../../src/data/seed.js';

// Frontend ke UNITS se bilkul wahi (1 maund = 40 kg, 1 ton = 1000 kg).
const KG_PER_UNIT = { kg: 1, maund: 40, ton: 1000 };

const kgFor = (quantity, unit) => Number(quantity || 0) * (KG_PER_UNIT[unit] ?? 1);

// Test mein hashing slow na ho, is liye wahan kam rounds. Asli apps mein 12.
const bcryptRounds = env.isTest ? 4 : 12;

const asDate = (value) => {
  if (value instanceof Date) return value;
  // 'YYYY-MM-DD' ko UTC midnight banao, taake timezone se din na badle.
  return new Date(String(value).length === 10 ? `${value}T00:00:00.000Z` : value);
};

const textOrNull = (value) => (value === undefined || value === '' ? null : value);

// ---------------------------------------------------------------------------
// 1. Districts
// ---------------------------------------------------------------------------

async function seedDistricts() {
  for (const district of DISTRICTS) {
    const data = {
      province: district.province,
      name: district.name,
      latitude: String(district.latitude),
      longitude: String(district.longitude),
    };

    await prisma.district.upsert({
      where: { province_name: { province: data.province, name: data.name } },
      create: data,
      update: { latitude: data.latitude, longitude: data.longitude },
    });
  }

  return prisma.district.count();
}

// ---------------------------------------------------------------------------
// 2. Pehla admin
// ---------------------------------------------------------------------------

async function seedAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error(
      'ADMIN_EMAIL aur ADMIN_PASSWORD .env mein set karein (dono zaroori hain). ' +
        'Example ke liye .env.example dekhen.',
    );
  }

  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, bcryptRounds);

  const admin = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      passwordHash,
      role: 'admin',
      fullName: 'AgriNova Admin',
      registrationStatus: 'approved',
      active: true,
    },
    // Seed dobara chalne par admin ka password .env wali value par set ho jata
    // hai, taake bhool jane par bhi rasta khula rahe.
    update: {
      passwordHash,
      role: 'admin',
      registrationStatus: 'approved',
      active: true,
    },
  });

  return admin;
}

// ---------------------------------------------------------------------------
// 3. Demo data (sirf development)
// ---------------------------------------------------------------------------

async function seedDemoData() {
  if (!env.DEMO_PASSWORD) {
    throw new Error(
      'DEMO_PASSWORD .env mein set karein (demo accounts ka password). ' +
        'Example ke liye .env.example dekhen.',
    );
  }

  const demoHash = await bcrypt.hash(env.DEMO_PASSWORD, bcryptRounds);

  // --- Users ---
  for (const user of seedUsers) {
    const data = {
      role: user.role,
      email: user.email.toLowerCase(),
      passwordHash: demoHash,
      fullName: user.fullName,
      phone: textOrNull(user.phone),
      province: textOrNull(user.province),
      district: textOrNull(user.district),
      tehsil: textOrNull(user.tehsil),
      village: textOrNull(user.village),
      address: textOrNull(user.address),
      farmSize: user.farmSize === undefined ? null : String(user.farmSize),
      landUnit: textOrNull(user.landUnit),
      soilType: textOrNull(user.soilType),
      irrigation: textOrNull(user.irrigation),
      experienceYears: user.experienceYears ?? null,
      businessName: textOrNull(user.businessName),
      description: textOrNull(user.description),
      registrationStatus: user.registrationStatus ?? 'approved',
      registrationNote: textOrNull(user.registrationNote),
      active: user.active ?? true,
      createdAt: asDate(user.createdAt),
    };

    await prisma.user.upsert({ where: { id: user.id }, create: { id: user.id, ...data }, update: data });
  }

  // --- Preferences (do accounts, taake table khali na rahe) ---
  await prisma.userPreference.upsert({
    where: { userId: 'usr_f01' },
    create: { userId: 'usr_f01' },
    update: {},
  });
  await prisma.userPreference.upsert({
    where: { userId: 'usr_b01' },
    create: { userId: 'usr_b01', marketDigest: true },
    update: {},
  });

  // --- Harvests ---
  for (const harvest of seedHarvests) {
    const data = {
      farmerId: harvest.farmerId,
      crop: harvest.crop,
      category: textOrNull(harvest.category),
      quantity: String(harvest.quantity),
      unit: harvest.unit,
      quantityKg: String(kgFor(harvest.quantity, harvest.unit)),
      pricePerUnit: String(harvest.pricePerUnit),
      harvestDate: asDate(harvest.harvestDate),
      province: harvest.province,
      district: harvest.district,
      village: textOrNull(harvest.village),
      grade: textOrNull(harvest.grade),
      description: textOrNull(harvest.description),
      listingStatus: harvest.listingStatus ?? 'draft',
      availability: harvest.availability ?? 'available',
      createdAt: asDate(harvest.createdAt),
    };

    await prisma.harvest.upsert({ where: { id: harvest.id }, create: { id: harvest.id, ...data }, update: data });
  }

  // --- Services + unki crops ---
  for (const service of seedServices) {
    const isStorage = service.kind === 'storage';
    const data = {
      providerId: service.providerId,
      kind: service.kind,
      title: service.title,
      storageType: textOrNull(service.storageType),
      vehicleType: textOrNull(service.vehicleType),
      province: service.province,
      district: service.district,
      capacityKg: String(service.capacityKg),
      availableCapacityKg:
        service.availableCapacityKg === undefined ? null : String(service.availableCapacityKg),
      pricePerKgPerMonth:
        service.pricePerKgPerMonth === undefined ? null : String(service.pricePerKgPerMonth),
      baseFee: service.baseFee === undefined ? null : String(service.baseFee),
      pricePerKm: service.pricePerKm === undefined ? null : String(service.pricePerKm),
      facilities: isStorage ? (service.facilities ?? []) : [],
      transportTypes: isStorage ? [] : (service.transportTypes ?? []),
      serviceAreas: isStorage ? [] : (service.serviceAreas ?? []),
      description: textOrNull(service.description),
      listingStatus: service.listingStatus ?? 'pending',
      availability: service.availability ?? 'available',
      adminNote: textOrNull(service.adminNote),
      createdAt: asDate(service.createdAt),
    };

    await prisma.service.upsert({
      where: { id: service.id },
      create: { id: service.id, ...data },
      update: data,
    });

    await prisma.serviceCrop.deleteMany({ where: { serviceId: service.id } });
    if (service.supportedCrops?.length) {
      await prisma.serviceCrop.createMany({
        data: service.supportedCrops.map((crop) => ({ serviceId: service.id, crop })),
      });
    }
  }

  // --- Bookings ---
  for (const booking of seedBookings) {
    const data = {
      kind: booking.kind,
      serviceId: booking.serviceId,
      providerId: booking.providerId,
      farmerId: booking.farmerId,
      crop: booking.crop,
      quantityKg: String(booking.quantityKg),
      date: asDate(booking.date),
      durationMonths: booking.durationMonths ?? null,
      pickupLocation: textOrNull(booking.pickupLocation),
      destination: textOrNull(booking.destination),
      distanceKm: booking.distanceKm === undefined ? null : String(booking.distanceKm),
      estimatedCost: String(booking.estimatedCost),
      status: booking.status ?? 'pending',
      providerNote: textOrNull(booking.providerNote),
      sharedPlanKey: textOrNull(booking.sharedPlanKey),
      createdAt: asDate(booking.createdAt),
    };

    await prisma.booking.upsert({ where: { id: booking.id }, create: { id: booking.id, ...data }, update: data });
  }

  // --- Inquiries ---
  const farmerPhones = new Map(seedUsers.filter((u) => u.role === 'farmer').map((u) => [u.id, u.phone]));

  for (const inquiry of seedInquiries) {
    const accepted = inquiry.status === 'accepted';
    const data = {
      harvestId: inquiry.harvestId,
      farmerId: inquiry.farmerId,
      buyerId: inquiry.buyerId,
      quantity: String(inquiry.quantity),
      offeredPrice: String(inquiry.offeredPrice),
      message: inquiry.message,
      status: inquiry.status ?? 'pending',
      reply: textOrNull(inquiry.reply),
      // Phone sirf accepted inquiry par, wahi jo frontend karta hai.
      buyerPhone: accepted ? textOrNull(inquiry.buyerPhone) : null,
      farmerPhone: accepted ? textOrNull(farmerPhones.get(inquiry.farmerId)) : null,
      answeredAt: accepted ? asDate(inquiry.createdAt) : null,
      createdAt: asDate(inquiry.createdAt),
    };

    await prisma.inquiry.upsert({ where: { id: inquiry.id }, create: { id: inquiry.id, ...data }, update: data });
  }

  // --- Notifications ---
  for (const notification of seedNotifications) {
    const data = {
      userId: notification.userId,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      isRead: Boolean(notification.read),
      createdAt: asDate(notification.createdAt),
    };

    await prisma.notification.upsert({
      where: { id: notification.id },
      create: { id: notification.id, ...data },
      update: data,
    });
  }

  // --- Activities (+ kis kis ko dikhe) ---
  for (const activity of seedActivities) {
    const data = {
      title: activity.title,
      message: activity.message,
      type: activity.type,
      createdAt: asDate(activity.createdAt),
    };

    await prisma.activity.upsert({
      where: { id: activity.id },
      create: { id: activity.id, ...data },
      update: data,
    });

    await prisma.activityUser.deleteMany({ where: { activityId: activity.id } });
    await prisma.activityUser.createMany({
      data: activity.userIds.map((userId) => ({ activityId: activity.id, userId })),
    });
  }

  // --- Reports ---
  for (const report of seedReports) {
    const data = {
      reporterId: report.reporterId,
      targetType: report.targetType,
      targetId: report.targetId,
      reason: report.reason,
      status: report.status ?? 'open',
      adminNote: textOrNull(report.adminNote),
      createdAt: asDate(report.createdAt),
    };

    await prisma.report.upsert({ where: { id: report.id }, create: { id: report.id, ...data }, update: data });
  }

  // --- Recommendations (crop advisor history) ---
  for (const item of seedRecommendations) {
    const data = {
      farmerId: item.farmerId,
      input: item.input,
      recommendedCrop: item.recommended.crop,
      appCrop: item.recommended.crop,
      probability: item.recommended.score ? String(item.recommended.score / 100) : null,
      alternatives: item.alternatives ?? [],
      confidence: 'high',
      modelUsed: 'demo',
      engine: 'rules',
      modelVersion: 'demo',
      createdAt: asDate(item.createdAt),
    };

    await prisma.recommendation.upsert({
      where: { id: item.id },
      create: { id: item.id, ...data },
      update: data,
    });
  }

  // --- Shared logistics responses ---
  for (const [farmerId, response] of [
    ['usr_f01', 'accepted'],
    ['usr_f02', 'declined'],
  ]) {
    await prisma.sharedPlanResponse.upsert({
      where: { planKey_farmerId: { planKey: 'demo-wheat-sahiwal', farmerId } },
      create: { planKey: 'demo-wheat-sahiwal', farmerId, response },
      update: { response },
    });
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export async function runSeed({ demo = env.isDevelopment } = {}) {
  const districtCount = await seedDistricts();
  const admin = await seedAdmin();

  if (demo) {
    await seedDemoData();
  }

  const counts = {
    districts: districtCount,
    users: await prisma.user.count(),
    harvests: await prisma.harvest.count(),
    services: await prisma.service.count(),
    bookings: await prisma.booking.count(),
    inquiries: await prisma.inquiry.count(),
    notifications: await prisma.notification.count(),
    activities: await prisma.activity.count(),
    reports: await prisma.report.count(),
    recommendations: await prisma.recommendation.count(),
  };

  console.log(`Admin ready: ${admin.email}`);
  console.log(demo ? 'Demo data: seeded (development)' : 'Demo data: skipped (not development)');
  console.log('Row counts:', counts);

  return counts;
}

// Sirf tab chalao jab yeh file seedha `node prisma/seed.js` se chale
// (test isse import karta hai, us waqt khud nahi chalna chahiye).
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runSeed()
    .catch((error) => {
      console.error('Seed failed:', error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
