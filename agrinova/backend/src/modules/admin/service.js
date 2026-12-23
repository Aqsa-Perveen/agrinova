// Admin dashboard, users, provider registrations aur service listing review.
//
// Rules (plan se):
// - Admin account ko suspend nahi kiya ja sakta.
// - Registration sirf providers ki hoti hai, aur sirf `pending` par faisla hota hai.
// - Listing review bhi sirf `pending` par.
// - Har faisla notification (jis ka taluq ho) aur activity feed mein jata hai,
//   usi transaction mein.

import { prisma } from '../../db/prisma.js';
import { conflict, notFound } from '../../lib/errors.js';
import { logActivity, notify } from '../../lib/notify.js';
import { publicUser } from '../../lib/publicUser.js';
import { bookingDto } from '../bookings/service.js';
import { harvestDto, photosFor } from '../harvests/service.js';
import { inquiryDto } from '../inquiries/service.js';
import { applyListingReview, photosForServices, serviceDto } from '../services/service.js';
import { computePlans, planDto } from '../sharedLogistics/service.js';

const PROVIDER_ROLES = ['storage_provider', 'transport_provider'];

export async function getOverview() {
  const [
    users,
    farmers,
    buyers,
    storage,
    transport,
    admins,
    suspended,
    publishedHarvests,
    approvedListings,
    pendingRegistrations,
    pendingListings,
    pendingBookings,
    openReports,
    inquiries,
    harvestKg,
    bookingValue,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'farmer' } }),
    prisma.user.count({ where: { role: 'buyer' } }),
    prisma.user.count({ where: { role: 'storage_provider' } }),
    prisma.user.count({ where: { role: 'transport_provider' } }),
    prisma.user.count({ where: { role: 'admin' } }),
    prisma.user.count({ where: { active: false } }),
    prisma.harvest.count({ where: { listingStatus: 'published' } }),
    prisma.service.count({ where: { listingStatus: 'approved' } }),
    prisma.user.count({
      where: { role: { in: PROVIDER_ROLES }, registrationStatus: 'pending' },
    }),
    prisma.service.count({ where: { listingStatus: 'pending' } }),
    prisma.booking.count({ where: { status: 'pending' } }),
    prisma.report.count({ where: { status: 'open' } }),
    prisma.inquiry.count(),
    prisma.harvest.aggregate({
      where: { listingStatus: 'published' },
      _sum: { quantityKg: true },
    }),
    prisma.booking.aggregate({
      where: { status: { not: 'cancelled' } },
      _sum: { estimatedCost: true },
    }),
  ]);

  return {
    counts: {
      users,
      farmers,
      buyers,
      storage,
      transport,
      admins,
      suspended,
      harvests: publishedHarvests,
      listings: approvedListings,
      pendingRegistrations,
      pendingListings,
      pendingBookings,
      openReports,
      inquiries,
    },
    value: {
      marketplaceKg: Number(harvestKg._sum.quantityKg ?? 0),
      bookingValue: Number(bookingValue._sum.estimatedCost ?? 0),
    },
  };
}

export async function listUsers({ page, pageSize, role, q, active, registrationStatus }) {
  const where = {
    ...(role ? { role } : {}),
    ...(active !== undefined ? { active: active === 'true' } : {}),
    ...(registrationStatus ? { registrationStatus } : {}),
  };

  // Naam ya email se search — dono par.
  if (q) {
    where.OR = [
      { fullName: { contains: q } },
      { email: { contains: q.toLowerCase() } },
      { businessName: { contains: q } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items: rows.map(publicUser), page, pageSize, total };
}

export async function setUserActive(userId, active, adminUser) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Account not found.');

  // Admin ko admin suspend nahi kar sakta — frontend ka wahi paigham.
  if (user.role === 'admin') {
    throw conflict('Administrator accounts cannot be suspended.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.user.update({ where: { id: user.id }, data: { active } });

    await logActivity(tx, [adminUser.id, user.id], {
      title: active ? 'Account re-activated' : 'Account suspended',
      message: `${user.fullName} (${user.role.replace('_', ' ')}) was ${
        active ? 're-activated' : 'suspended'
      } by an administrator.`,
      type: 'user',
    });

    return row;
  });

  return publicUser(updated);
}

// Provider registrations: pending pehle, phir naye.
export async function listRegistrations({ page, pageSize, status }) {
  const where = {
    role: { in: PROVIDER_ROLES },
    ...(status ? { registrationStatus: status } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' } }),
  ]);

  const ordered = rows.sort((a, b) => {
    const rank = (user) => (user.registrationStatus === 'pending' ? 0 : 1);
    return rank(a) - rank(b) || new Date(b.createdAt) - new Date(a.createdAt);
  });

  const start = (page - 1) * pageSize;
  return {
    items: ordered.slice(start, start + pageSize).map(publicUser),
    page,
    pageSize,
    total,
  };
}

export async function reviewRegistration(userId, { decision, note }, adminUser) {
  const registrationStatus = decision === 'approved' ? 'approved' : 'rejected';

  const updated = await prisma.$transaction(async (tx) => {
    // Lock the account row, then check its status inside the transaction so
    // two admins cannot review the same registration at the same time.
    const locked = await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    if (!locked.length) throw notFound('Account not found.');

    const user = await tx.user.findUnique({ where: { id: userId } });

    // Sirf providers ki registration hoti hai; baqi par 404.
    if (!user || !PROVIDER_ROLES.includes(user.role)) {
      throw notFound('Account not found.');
    }

    if (user.registrationStatus !== 'pending') {
      throw conflict('This registration was already reviewed.');
    }

    const row = await tx.user.update({
      where: { id: user.id },
      data: { registrationStatus, registrationNote: note || null },
    });

    await notify(tx, [user.id], {
      title: `Registration ${registrationStatus}`,
      message:
        registrationStatus === 'approved'
          ? 'Your provider registration is approved. You can now submit service listings.'
          : `Your registration was rejected. ${note || ''}`.trim(),
      type: 'account',
    });

    await logActivity(tx, [adminUser.id, user.id], {
      title: `Provider registration ${registrationStatus}`,
      message: `${user.businessName || user.fullName} was ${registrationStatus}.`,
      type: 'user',
    });

    return row;
  });

  return publicUser(updated);
}

export async function listServiceListings({ page, pageSize, status, kind }) {
  const where = {
    ...(status ? { listingStatus: status } : {}),
    ...(kind ? { kind } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      include: { provider: true, crops: true },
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

export async function reviewServiceListing(serviceId, { decision, note }, adminUser) {
  await prisma.$transaction(async (tx) => {
    // Lock the listing row, then check its status inside the transaction.
    const locked = await tx.$queryRaw`SELECT id FROM services WHERE id = ${serviceId} FOR UPDATE`;
    if (!locked.length) throw notFound('Service not found.');

    const service = await tx.service.findUnique({
      where: { id: serviceId },
      include: { provider: true, crops: true },
    });

    if (!service) throw notFound('Service not found.');
    if (service.listingStatus !== 'pending') {
      throw conflict('This listing was already reviewed.');
    }

    await applyListingReview(tx, service, decision, note, adminUser);
  });

  const updated = await prisma.service.findUnique({
    where: { id: serviceId },
    include: { provider: true, crops: true },
  });

  const photos = await photosForServices([serviceId]);
  return serviceDto(updated, {
    photos: photos.get(serviceId) ?? [],
    provider: updated.provider,
  });
}

// ---------------------------------------------------------------------------
// Phase 7: platform bhar ki lists (bookings, inquiries, harvests, logistics,
// activities) — sirf admin ke liye.
// ---------------------------------------------------------------------------

export async function listBookings({ page, pageSize, status, kind }) {
  const where = {
    ...(status ? { status } : {}),
    ...(kind ? { kind } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: { service: true, farmer: true, provider: true },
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

export async function listInquiries({ page, pageSize, status }) {
  const where = status ? { status } : {};

  const [total, rows] = await Promise.all([
    prisma.inquiry.count({ where }),
    prisma.inquiry.findMany({
      where,
      include: { harvest: true, buyer: true, farmer: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosFor([...new Set(rows.map((row) => row.harvestId))]);

  return {
    items: rows.map((row) => inquiryDto(row, photos.get(row.harvestId) ?? [])),
    page,
    pageSize,
    total,
  };
}

export async function listHarvests({ page, pageSize, status }) {
  const where = status ? { listingStatus: status } : {};

  const [total, rows] = await Promise.all([
    prisma.harvest.count({ where }),
    prisma.harvest.findMany({
      where,
      include: { farmer: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosFor(rows.map((row) => row.id));

  return {
    items: rows.map((row) => ({
      ...harvestDto(row, photos.get(row.id) ?? []),
      farmerName: row.farmer?.fullName ?? 'Farmer',
    })),
    page,
    pageSize,
    total,
  };
}

// Admin take-down: listing marketplace se hata kar draft kar deta hai.
export async function takeDownHarvest(id, { reason }, adminUser) {
  const harvest = await prisma.harvest.findUnique({
    where: { id },
    include: { farmer: true },
  });

  if (!harvest) throw notFound('Harvest not found.');

  const updated = await prisma.$transaction(async (tx) => {
    // Only the listing status changes. A reserved or sold harvest keeps its
    // availability so an accepted deal is not silently reopened by a take-down.
    const row = await tx.harvest.update({
      where: { id },
      data: { listingStatus: 'draft', adminNote: reason || null },
      include: { farmer: true },
    });

    await notify(tx, [harvest.farmerId], {
      title: 'Listing taken down',
      message: `Your ${harvest.crop} listing was taken down by an administrator.${
        reason ? ` Reason: ${reason}` : ''
      }`,
      type: 'admin',
    });

    await logActivity(tx, [adminUser.id, harvest.farmerId], {
      title: 'Harvest taken down',
      message: `A ${harvest.crop} listing was removed from the marketplace.`,
      type: 'harvest',
    });

    return row;
  });

  const photos = await photosFor([updated.id]);
  return {
    ...harvestDto(updated, photos.get(updated.id) ?? []),
    farmerName: updated.farmer?.fullName ?? 'Farmer',
  };
}

// Admin ko sab plans dikhte hain (farmer ko sirf apne).
export async function listSharedLogistics() {
  const plans = await computePlans();
  return { items: plans.map((plan) => planDto(plan, { includePhone: true })), total: plans.length };
}

export async function listActivities({ page, pageSize }) {
  const [total, rows] = await Promise.all([
    prisma.activity.count(),
    prisma.activity.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      type: row.type,
      createdAt: row.createdAt,
    })),
    page,
    pageSize,
    total,
  };
}
