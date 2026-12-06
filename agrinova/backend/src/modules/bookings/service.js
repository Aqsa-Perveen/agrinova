// Bookings: storage aur transport dono.
//
// Sab se nazuk hissa capacity hai. Storage booking accept hone par free
// capacity ghatti hai. Agar do requests ek saath aa jayen to simple
// "parho, phir likho" se capacity manfi ho sakti hai, is liye kam hone ka kaam
// ek hi SQL statement karta hai:
//
//   UPDATE services
//      SET available_capacity_kg = available_capacity_kg - ?
//    WHERE id = ? AND available_capacity_kg >= ?
//
// Agar zero rows badlin to matlab capacity khatam thi — wohi 409. Yeh statement
// database khud atomically chalata hai, is liye 20 parallel accepts mein bhi
// capacity kabhi manfi nahi hoti.
//
// Paise ka hisaab hamesha server karta hai; client ka bheja hua `estimatedCost`
// schema strict hone ki wajah se reject ho jata hai.

import { prisma } from '../../db/prisma.js';
import { conflict, notFound, validationFailed } from '../../lib/errors.js';
import { logActivity, notify } from '../../lib/notify.js';
import { isServiceBookable } from '../../lib/visibility.js';
import { photosForServices } from '../services/service.js';

const num = (value) => Number(value ?? 0);

const money = (value) => num(value).toLocaleString('en-US');

// Aaj ka din Asia/Karachi ke hisaab se (server kisi bhi timezone mein ho).
const todayInKarachi = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

const dateOnly = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

// Frontend ke `estimateCost` ka bilkul wahi hisaab.
export function estimateCost(kind, service, { quantityKg, durationMonths, distanceKm }) {
  if (kind === 'storage') {
    return num(quantityKg) * num(service.pricePerKgPerMonth) * num(durationMonths || 1);
  }
  return num(service.baseFee) + num(service.pricePerKm) * num(distanceKm || 0);
}

// Paisa do decimal tak (DECIMAL(12,2) column mein wahi jata hai).
const round2 = (value) => Math.round(num(value) * 100) / 100;

export const bookingDto = (booking, { photos = [] } = {}) => {
  const accepted = ['accepted', 'completed'].includes(booking.status);
  const farmer = booking.farmer;
  const provider = booking.provider;

  return {
    id: booking.id,
    kind: booking.kind,
    serviceId: booking.serviceId,
    serviceTitle: booking.service?.title ?? '',
    providerId: booking.providerId,
    providerName: provider?.businessName || provider?.fullName || 'Provider',
    farmerId: booking.farmerId,
    farmerName: farmer?.fullName ?? 'Farmer',
    farmerLocation: farmer?.village
      ? `${farmer.village}, ${farmer.district ?? ''}`.replace(/, $/, '')
      : (farmer?.district ?? ''),
    crop: booking.crop,
    quantityKg: num(booking.quantityKg),
    date: dateOnly(booking.date),
    durationMonths: booking.durationMonths ?? null,
    pickupLocation: booking.pickupLocation ?? '',
    destination: booking.destination ?? '',
    distanceKm: booking.distanceKm == null ? null : num(booking.distanceKm),
    estimatedCost: num(booking.estimatedCost),
    status: booking.status,
    providerNote: booking.providerNote ?? '',
    sharedPlanKey: booking.sharedPlanKey ?? null,
    respondedAt: booking.respondedAt,
    completedAt: booking.completedAt,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,

    // Phone sirf accepted/completed booking par doosri party ko (plan ki
    // privacy rule). Warna hamesha null.
    farmerPhone: accepted ? (farmer?.phone ?? null) : null,
    providerPhone: accepted ? (provider?.phone ?? null) : null,
    servicePhotos: photos,
  };
};

const include = {
  service: true,
  farmer: true,
  provider: true,
};

async function withPhotos(booking) {
  const photos = await photosForServices([booking.serviceId]);
  return bookingDto(booking, { photos: photos.get(booking.serviceId) ?? [] });
}

async function loadService(id) {
  const service = await prisma.service.findUnique({
    where: { id },
    include: { provider: true, crops: true },
  });
  if (!service) throw notFound('That service no longer exists.');
  return service;
}

// Kind ke hisaab se lazmi fields — frontend ke validateBooking se wahi.
function bookingFields(service, data) {
  const fields = {};
  const quantityKg = num(data.quantityKg);

  if (!quantityKg || quantityKg <= 0) fields.quantityKg = 'Enter the quantity in kg';

  if (service.kind === 'storage') {
    if (!Number(data.durationMonths) || Number(data.durationMonths) < 1) {
      fields.durationMonths = 'Choose at least one month';
    }
    const crops = (service.crops ?? []).map((row) => row.crop);
    if (!crops.includes(data.crop)) fields.crop = `This store does not accept ${data.crop}`;

    const free = num(service.availableCapacityKg);
    if (quantityKg > free) {
      fields.quantityKg = `Only ${free.toLocaleString()} kg is free`;
    }
  } else {
    if (!data.pickupLocation) fields.pickupLocation = 'Enter the pickup location';
    if (!data.destination) fields.destination = 'Enter the destination';
    if (!Number(data.distanceKm) || Number(data.distanceKm) <= 0) {
      fields.distanceKm = 'Enter the distance in km';
    }
    const capacity = num(service.capacityKg);
    if (quantityKg > capacity) {
      fields.quantityKg = `This vehicle carries up to ${capacity.toLocaleString()} kg`;
    }
  }

  if (!data.date) {
    fields.date = 'Choose a date';
  } else if (data.date < todayInKarachi()) {
    // Purani date sirf 422 — client ka calendar bhi yahi rokta hai.
    fields.date = 'Choose today or a future date';
  }

  return fields;
}

// GET /bookings/estimate — sirf number, kuch banta nahi.
export async function estimate(farmer, query) {
  const service = await loadService(query.serviceId);

  if (!isServiceBookable(service)) throw notFound('That service no longer exists.');

  const quantityKg = num(query.quantityKg);
  const cost = estimateCost(service.kind, service, {
    quantityKg,
    durationMonths: query.durationMonths,
    distanceKm: query.distanceKm,
  });

  return {
    serviceId: service.id,
    kind: service.kind,
    quantityKg,
    durationMonths: service.kind === 'storage' ? Number(query.durationMonths || 1) : null,
    distanceKm: service.kind === 'transport' ? Number(query.distanceKm || 0) : null,
    estimatedCost: round2(cost),
  };
}

export async function createBooking(farmer, data) {
  const booking = await prisma.$transaction(async (tx) => {
    const service = await tx.service.findUnique({
      where: { id: data.serviceId },
      include: { provider: true, crops: true },
    });

    if (!service) throw notFound('That service no longer exists.');
    if (!isServiceBookable(service)) {
      throw conflict('This service is not available for booking right now.');
    }

    const fields = bookingFields(service, data);
    if (Object.keys(fields).length) throw validationFailed(fields);

    const quantityKg = num(data.quantityKg);

    // Double click / double submit se bachao: bilkul wohi pending request
    // dobara aaye to naya record nahi banta (Idempotency-Key ke bagair bhi).
    const duplicate = await tx.booking.count({
      where: {
        farmerId: farmer.id,
        serviceId: service.id,
        status: 'pending',
        crop: data.crop,
        quantityKg,
        date: new Date(`${data.date}T00:00:00.000Z`),
      },
    });
    if (duplicate > 0) {
      throw conflict('You already have an identical pending booking request.');
    }

    const estimatedCost = round2(
      estimateCost(service.kind, service, {
        quantityKg,
        durationMonths: data.durationMonths,
        distanceKm: data.distanceKm,
      }),
    );

    const created = await tx.booking.create({
      data: {
        kind: service.kind,
        serviceId: service.id,
        providerId: service.providerId,
        farmerId: farmer.id,
        crop: data.crop,
        quantityKg,
        date: new Date(`${data.date}T00:00:00.000Z`),
        durationMonths: service.kind === 'storage' ? Number(data.durationMonths) : null,
        pickupLocation: service.kind === 'transport' ? (data.pickupLocation ?? '') : null,
        destination: service.kind === 'transport' ? (data.destination ?? '') : null,
        distanceKm: service.kind === 'transport' ? num(data.distanceKm) : null,
        estimatedCost,
        status: 'pending',
        sharedPlanKey: data.sharedPlanKey ?? null,
      },
      include,
    });

    const providerName = service.provider?.businessName || service.provider?.fullName || 'Provider';

    await notify(tx, [service.providerId], {
      title: 'New booking request',
      message: `${farmer.fullName} requested ${data.crop} ${service.kind} — PKR ${money(
        estimatedCost,
      )}.`,
      type: 'booking',
    });

    await notify(tx, [farmer.id], {
      title: 'Booking request sent',
      message: `Your ${service.kind} request for ${service.title} is waiting for the provider.`,
      type: 'booking',
    });

    await logActivity(tx, [farmer.id, service.providerId], {
      title: 'Booking requested',
      message: `${farmer.fullName} requested ${service.kind} from ${providerName} for ${
        data.crop
      } (${quantityKg.toLocaleString()} kg).`,
      type: 'booking',
    });

    return created;
  });

  return withPhotos(booking);
}

export async function listMine(user, { page, pageSize, status }) {
  const where = {
    ...(user.role === 'farmer' ? { farmerId: user.id } : { providerId: user.id }),
    ...(status ? { status } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosForServices([...new Set(rows.map((row) => row.serviceId))]);

  return {
    items: rows.map((row) =>
      bookingDto(row, { photos: photos.get(row.serviceId) ?? [] }),
    ),
    page,
    pageSize,
    total,
  };
}

// Booking row lock — ek hi booking par do clicks ek saath na chalen.
async function lockBooking(tx, id) {
  const rows = await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw notFound('Booking not found.');
}

export async function respondToBooking(id, providerUser, { status, note }) {
  const booking = await prisma.$transaction(async (tx) => {
    await lockBooking(tx, id);

    const row = await tx.booking.findUnique({ where: { id }, include });

    // Kisi aur provider ki booking par 404.
    if (!row || row.providerId !== providerUser.id) throw notFound('Booking not found.');
    if (row.status !== 'pending') throw conflict('This request was already handled.');
    if (status === 'rejected' && !String(note ?? '').trim()) {
      throw validationFailed({ note: 'Please give the farmer a reason for rejecting.' });
    }

    // Capacity sirf tab ghatti hai jab booking accept ho rahi ho.
    if (status === 'accepted' && row.kind === 'storage') {
      const quantityKg = num(row.quantityKg);
      const affected = await tx.$executeRaw`
        UPDATE services
           SET available_capacity_kg = available_capacity_kg - ${quantityKg}
         WHERE id = ${row.serviceId}
           AND available_capacity_kg >= ${quantityKg}
      `;

      if (affected === 0) {
        throw conflict('Not enough free capacity for this booking any more.');
      }
    }

    const updated = await tx.booking.update({
      where: { id },
      data: {
        status,
        providerNote: note || '',
        respondedAt: new Date(),
      },
      include,
    });

    const providerName =
      providerUser.businessName || providerUser.fullName || 'The provider';

    await notify(tx, [row.farmerId], {
      title: status === 'accepted' ? 'Booking accepted' : 'Booking rejected',
      message:
        status === 'accepted'
          ? `${providerName} accepted your ${row.kind} booking for ${row.crop}.`
          : `${providerName} rejected your booking. ${note}`,
      type: 'booking',
    });

    await logActivity(tx, [row.farmerId, row.providerId], {
      title: status === 'accepted' ? 'Booking accepted' : 'Booking rejected',
      message:
        status === 'accepted'
          ? `${providerName} accepted ${row.farmer.fullName}'s ${row.kind} booking for ${row.crop}.`
          : `${providerName} rejected ${row.farmer.fullName}'s booking for ${row.crop}.`,
      type: 'booking',
    });

    return updated;
  });

  return withPhotos(booking);
}

// Capacity wapas dena — `capacity_kg` se kabhi zyada nahi.
async function restoreCapacity(tx, serviceId, quantityKg) {
  await tx.$executeRaw`
    UPDATE services
       SET available_capacity_kg = LEAST(
             capacity_kg,
             COALESCE(available_capacity_kg, 0) + ${num(quantityKg)}
           )
     WHERE id = ${serviceId}
  `;
}

export async function completeBooking(id, providerUser) {
  const booking = await prisma.$transaction(async (tx) => {
    await lockBooking(tx, id);

    const row = await tx.booking.findUnique({ where: { id }, include });
    if (!row || row.providerId !== providerUser.id) throw notFound('Booking not found.');
    if (row.status !== 'accepted') {
      throw conflict('Only accepted bookings can be completed.');
    }

    if (row.kind === 'storage') {
      await restoreCapacity(tx, row.serviceId, row.quantityKg);
    }

    const updated = await tx.booking.update({
      where: { id },
      data: { status: 'completed', completedAt: new Date() },
      include,
    });

    await notify(tx, [row.farmerId], {
      title: 'Booking completed',
      message: `${row.service.title} marked your booking as completed.`,
      type: 'booking',
    });

    await logActivity(tx, [row.farmerId, row.providerId], {
      title: 'Booking completed',
      message: `${row.service.title} completed ${row.farmer.fullName}'s ${row.kind} booking for ${row.crop}.`,
      type: 'booking',
    });

    return updated;
  });

  return withPhotos(booking);
}

export async function cancelBooking(id, farmer) {
  const booking = await prisma.$transaction(async (tx) => {
    await lockBooking(tx, id);

    const row = await tx.booking.findUnique({ where: { id }, include });
    if (!row || row.farmerId !== farmer.id) throw notFound('Booking not found.');
    if (!['pending', 'accepted'].includes(row.status)) {
      throw conflict('This booking cannot be cancelled now.');
    }

    // Accepted storage booking cancel ho to capacity wapas.
    if (row.status === 'accepted' && row.kind === 'storage') {
      await restoreCapacity(tx, row.serviceId, row.quantityKg);
    }

    const updated = await tx.booking.update({
      where: { id },
      data: { status: 'cancelled', cancelledAt: new Date() },
      include,
    });

    await notify(tx, [row.providerId], {
      title: 'Booking cancelled',
      message: `${row.farmer.fullName} cancelled the ${row.kind} booking for ${row.crop}.`,
      type: 'booking',
    });

    await logActivity(tx, [row.farmerId, row.providerId], {
      title: 'Booking cancelled',
      message: `${row.farmer.fullName} cancelled the ${row.kind} booking for ${row.crop}.`,
      type: 'booking',
    });

    return updated;
  });

  return withPhotos(booking);
}
