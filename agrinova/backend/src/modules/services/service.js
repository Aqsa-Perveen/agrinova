// Provider ke service listings (storage aur transport).
//
// Business rules jo yahan lagte hain:
// - Sirf approved registration wala provider service bana sakta hai.
// - Kind provider ke role se aati hai: storage_provider -> storage,
//   transport_provider -> transport. Body se kind kabhi nahi aati.
// - Nayi ya badli hui listing hamesha `pending` hoti hai (admin approve kare).
// - Storage aur transport ke columns aik doosre ke liye null rehte hain.
// - Jis service par koi booking pending/accepted ho, woh delete nahi hoti.

import { prisma } from '../../db/prisma.js';
import { conflict, forbidden, notFound, validationFailed } from '../../lib/errors.js';
import { logActivity, notify, notifyAdmins } from '../../lib/notify.js';
import { isServiceBookable, publicServiceWhere } from '../../lib/visibility.js';

const num = (value) => (value == null ? null : Number(value));

const kindOf = (role) =>
  role === 'storage_provider' ? 'storage' : role === 'transport_provider' ? 'transport' : null;

export const serviceDto = (service, { photos = [], provider = null } = {}) => ({
  id: service.id,
  providerId: service.providerId,
  kind: service.kind,
  title: service.title,
  storageType: service.storageType ?? null,
  vehicleType: service.vehicleType ?? null,
  province: service.province,
  district: service.district,
  capacityKg: num(service.capacityKg),
  availableCapacityKg: num(service.availableCapacityKg),
  pricePerKgPerMonth: num(service.pricePerKgPerMonth),
  baseFee: num(service.baseFee),
  pricePerKm: num(service.pricePerKm),
  // Frontend `supportedCrops` alag array rakhta hai, is liye wohi shakal.
  supportedCrops: (service.crops ?? []).map((row) => row.crop),
  facilities: service.facilities ?? [],
  transportTypes: service.transportTypes ?? [],
  serviceAreas: service.serviceAreas ?? [],
  description: service.description ?? '',
  photos,
  listingStatus: service.listingStatus,
  availability: service.availability,
  adminNote: service.adminNote ?? null,
  providerName: provider?.businessName || provider?.fullName || 'Provider',
  providerStatus: provider?.registrationStatus ?? null,
  createdAt: service.createdAt,
  updatedAt: service.updatedAt,
});

// Ek hi query mein kai services ki photos.
export async function photosForServices(serviceIds, tx = prisma) {
  if (!serviceIds.length) return new Map();

  const rows = await tx.image.findMany({
    where: { ownerType: 'service', ownerId: { in: serviceIds } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });

  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.ownerId)) map.set(row.ownerId, []);
    map.get(row.ownerId).push(row.url);
  }
  return map;
}

async function replacePhotos(tx, serviceId, urls) {
  await tx.image.deleteMany({ where: { ownerType: 'service', ownerId: serviceId } });
  if (!urls.length) return;
  await tx.image.createMany({
    data: urls.map((url, index) => ({
      ownerType: 'service',
      ownerId: serviceId,
      url,
      position: index,
      isCover: index === 0,
    })),
  });
}

async function replaceCrops(tx, serviceId, crops) {
  await tx.serviceCrop.deleteMany({ where: { serviceId } });
  if (!crops.length) return;
  await tx.serviceCrop.createMany({
    data: [...new Set(crops)].map((crop) => ({ serviceId, crop })),
  });
}

const include = {
  provider: true,
  crops: true,
};

// Kind ke hisaab se lazmi fields. Paigham frontend ke validateService se wahi.
export function validateService(kind, data) {
  const fields = {};

  if (!data.title?.trim()) fields.title = 'Enter a service title';
  if (!data.province) fields.province = 'Choose a province';
  if (!data.district) fields.district = 'Choose a district';
  if (!Number(data.capacityKg) || Number(data.capacityKg) <= 0) {
    fields.capacityKg = 'Enter total capacity';
  }

  if (kind === 'storage') {
    if (!data.storageType) fields.storageType = 'Choose a storage type';
    if (Number(data.availableCapacityKg) > Number(data.capacityKg)) {
      fields.availableCapacityKg = 'Available capacity cannot exceed total capacity';
    }
    if (!Number(data.pricePerKgPerMonth) || Number(data.pricePerKgPerMonth) <= 0) {
      fields.pricePerKgPerMonth = 'Enter a monthly price';
    }
    if (!data.supportedCrops?.length) fields.supportedCrops = 'Choose at least one crop';
  } else {
    if (!data.vehicleType) fields.vehicleType = 'Choose a vehicle type';
    if (data.baseFee === undefined || data.baseFee === null || Number(data.baseFee) < 0) {
      fields.baseFee = 'Enter a base fee';
    }
    if (!Number(data.pricePerKm) || Number(data.pricePerKm) <= 0) {
      fields.pricePerKm = 'Enter a price per km';
    }
    if (!data.transportTypes?.length) fields.transportTypes = 'Choose at least one transport type';
    if (!data.serviceAreas?.length) fields.serviceAreas = 'Choose at least one service area';
  }

  return fields;
}

function assertValid(kind, data) {
  const fields = validateService(kind, data);
  if (Object.keys(fields).length) throw validationFailed(fields);
}

// Sirf apni service, warna 404 (taake pata na chale ke woh maujood hai).
async function ownService(id, providerId) {
  const service = await prisma.service.findFirst({ where: { id, providerId }, include });
  if (!service) throw notFound('Service not found.');
  return service;
}

const providerOf = (user) => {
  const kind = kindOf(user.role);
  if (!kind) throw forbidden('Only storage and transport providers can manage services.');
  return kind;
};

export async function createService(providerUser, data) {
  const kind = providerOf(providerUser);

  if (providerUser.registrationStatus !== 'approved') {
    throw forbidden('Your registration must be approved before adding services.');
  }

  assertValid(kind, data);

  const service = await prisma.$transaction(async (tx) => {
    const created = await tx.service.create({
      data: {
        providerId: providerUser.id,
        kind,
        title: data.title.trim(),
        storageType: kind === 'storage' ? data.storageType : null,
        vehicleType: kind === 'transport' ? data.vehicleType : null,
        province: data.province,
        district: data.district,
        capacityKg: data.capacityKg,
        availableCapacityKg:
          kind === 'storage' ? (data.availableCapacityKg ?? data.capacityKg) : null,
        pricePerKgPerMonth: kind === 'storage' ? data.pricePerKgPerMonth : null,
        baseFee: kind === 'transport' ? data.baseFee : null,
        pricePerKm: kind === 'transport' ? data.pricePerKm : null,
        facilities: kind === 'storage' ? (data.facilities ?? []) : [],
        transportTypes: kind === 'transport' ? (data.transportTypes ?? []) : [],
        serviceAreas: kind === 'transport' ? (data.serviceAreas ?? []) : [],
        description: data.description || null,
        // Nayi listing hamesha admin ki manzoori ka intezar karti hai.
        listingStatus: 'pending',
        availability: 'available',
      },
    });

    if (kind === 'storage') await replaceCrops(tx, created.id, data.supportedCrops ?? []);
    await replacePhotos(tx, created.id, data.photos ?? []);

    // Sab admins ko khabar — usi transaction mein.
    await notifyAdmins(tx, {
      title: 'New listing awaiting approval',
      message: `${providerUser.businessName || providerUser.fullName} submitted “${created.title}”.`,
      type: 'admin',
    });

    return tx.service.findUnique({ where: { id: created.id }, include });
  });

  const photos = await photosForServices([service.id]);
  return serviceDto(service, { photos: photos.get(service.id) ?? [], provider: service.provider });
}

export async function updateService(id, providerUser, data) {
  const existing = await ownService(id, providerUser.id);
  const kind = existing.kind;

  // Validation ke liye purani aur nayi values mila kar dekhte hain.
  const merged = {
    title: data.title ?? existing.title,
    province: data.province ?? existing.province,
    district: data.district ?? existing.district,
    capacityKg: data.capacityKg ?? Number(existing.capacityKg),
    storageType: data.storageType ?? existing.storageType,
    availableCapacityKg:
      data.availableCapacityKg ??
      (existing.availableCapacityKg == null ? undefined : Number(existing.availableCapacityKg)),
    pricePerKgPerMonth:
      data.pricePerKgPerMonth ??
      (existing.pricePerKgPerMonth == null ? undefined : Number(existing.pricePerKgPerMonth)),
    vehicleType: data.vehicleType ?? existing.vehicleType,
    baseFee: data.baseFee ?? (existing.baseFee == null ? undefined : Number(existing.baseFee)),
    pricePerKm:
      data.pricePerKm ?? (existing.pricePerKm == null ? undefined : Number(existing.pricePerKm)),
    supportedCrops: data.supportedCrops ?? existing.crops.map((row) => row.crop),
    transportTypes: data.transportTypes ?? existing.transportTypes ?? [],
    serviceAreas: data.serviceAreas ?? existing.serviceAreas ?? [],
  };

  assertValid(kind, merged);

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.service.update({
      where: { id: existing.id },
      data: {
        title: merged.title.trim(),
        province: merged.province,
        district: merged.district,
        capacityKg: merged.capacityKg,
        ...(kind === 'storage'
          ? {
              storageType: merged.storageType,
              availableCapacityKg: merged.availableCapacityKg ?? merged.capacityKg,
              pricePerKgPerMonth: merged.pricePerKgPerMonth,
            }
          : {
              vehicleType: merged.vehicleType,
              baseFee: merged.baseFee,
              pricePerKm: merged.pricePerKm,
            }),
        ...(data.facilities !== undefined ? { facilities: data.facilities } : {}),
        ...(data.transportTypes !== undefined && kind === 'transport'
          ? { transportTypes: data.transportTypes }
          : {}),
        ...(data.serviceAreas !== undefined && kind === 'transport'
          ? { serviceAreas: data.serviceAreas }
          : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        // Har tabdeeli dobara manzoori mangti hai (frontend ka wahi rule).
        listingStatus: 'pending',
        adminNote: null,
      },
      include,
    });

    if (data.supportedCrops !== undefined && kind === 'storage') {
      await replaceCrops(tx, existing.id, data.supportedCrops);
    }
    if (data.photos !== undefined) await replacePhotos(tx, existing.id, data.photos);

    return tx.service.findUnique({ where: { id: row.id }, include });
  });

  const photos = await photosForServices([updated.id]);
  return serviceDto(updated, { photos: photos.get(updated.id) ?? [], provider: updated.provider });
}

export async function deleteService(id, providerUser) {
  const existing = await ownService(id, providerUser.id);

  const openBookings = await prisma.booking.count({
    where: { serviceId: existing.id, status: { in: ['pending', 'accepted'] } },
  });
  if (openBookings > 0) {
    throw conflict('This service has open bookings. Complete or cancel them first.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.image.deleteMany({ where: { ownerType: 'service', ownerId: existing.id } });
    // service_crops cascade se khud chali jati hain.
    await tx.service.delete({ where: { id: existing.id } });
  });

  return null;
}

export async function toggleAvailability(id, providerUser) {
  const existing = await ownService(id, providerUser.id);

  if (existing.listingStatus !== 'approved') {
    throw conflict('Only approved services can be paused.');
  }

  const updated = await prisma.service.update({
    where: { id: existing.id },
    data: {
      availability: existing.availability === 'unavailable' ? 'available' : 'unavailable',
    },
    include,
  });

  const photos = await photosForServices([updated.id]);
  return serviceDto(updated, { photos: photos.get(updated.id) ?? [], provider: updated.provider });
}

export async function listForFarmer({ page, pageSize, kind, crop, district }) {
  const where = {
    ...publicServiceWhere(),
    ...(kind ? { kind } : {}),
    ...(district ? { district } : {}),
    ...(crop ? { crops: { some: { crop } } } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosForServices(rows.map((row) => row.id));

  return {
    // Phone/email yahan kabhi nahi — contact sirf accepted booking ke baad.
    items: rows.map((row) =>
      serviceDto(row, { photos: photos.get(row.id) ?? [], provider: row.provider }),
    ),
    page,
    pageSize,
    total,
  };
}

export async function listMine(providerId, { page, pageSize }) {
  const where = { providerId };

  const [total, rows] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosForServices(rows.map((row) => row.id));

  return {
    items: rows.map((row) =>
      serviceDto(row, { photos: photos.get(row.id) ?? [], provider: row.provider }),
    ),
    page,
    pageSize,
    total,
  };
}

export async function getService(id, viewer) {
  const service = await prisma.service.findUnique({ where: { id }, include });
  if (!service) throw notFound('Service not found.');

  const isOwner = service.providerId === viewer.id;
  const isAdmin = viewer.role === 'admin';

  // Plan: detail farmer, owner ya admin dekhta hai. Kisi aur role ko 404.
  const allowedRole = viewer.role === 'farmer';
  if (!isOwner && !isAdmin && !allowedRole) throw notFound('Service not found.');

  if (!isServiceBookable(service) && !isOwner && !isAdmin) {
    throw notFound('Service not found.');
  }

  const photos = await photosForServices([service.id]);
  return serviceDto(service, { photos: photos.get(service.id) ?? [], provider: service.provider });
}

// Provider dashboard ke numbers — frontend ke `providerStats` jaisa.
export async function providerStats(providerId) {
  const [services, bookings] = await Promise.all([
    prisma.service.findMany({ where: { providerId } }),
    prisma.booking.findMany({
      where: { providerId },
      select: { status: true, estimatedCost: true },
    }),
  ]);

  const live = services.filter(
    (service) => service.listingStatus === 'approved' && service.availability === 'available',
  );

  const countOf = (status) => bookings.filter((booking) => booking.status === status).length;

  return {
    services: services.length,
    live: live.length,
    pendingListings: services.filter((service) => service.listingStatus === 'pending').length,
    capacity: live.reduce(
      (sum, service) => sum + Number(service.availableCapacityKg ?? service.capacityKg ?? 0),
      0,
    ),
    pendingBookings: countOf('pending'),
    acceptedBookings: countOf('accepted'),
    completedBookings: countOf('completed'),
    earnings: bookings
      .filter((booking) => ['accepted', 'completed'].includes(booking.status))
      .reduce((sum, booking) => sum + Number(booking.estimatedCost ?? 0), 0),
  };
}

// Admin listing approve/reject karta hai — admin module isay use karta hai.
export async function applyListingReview(tx, service, decision, note, adminUser) {
  const listingStatus = decision === 'approved' ? 'approved' : 'rejected';

  const updated = await tx.service.update({
    where: { id: service.id },
    data: { listingStatus, adminNote: note || null },
  });

  await notify(tx, [service.providerId], {
    title: `Listing ${listingStatus}`,
    message: `“${service.title}” was ${listingStatus} by an administrator.${note ? ' Note: ' + note : ''}`,
    type: 'service',
  });

  await logActivity(tx, [adminUser.id, service.providerId], {
    title: `Service listing ${listingStatus}`,
    message: `“${service.title}” was ${listingStatus}.`,
    type: 'service',
  });

  return updated;
}
