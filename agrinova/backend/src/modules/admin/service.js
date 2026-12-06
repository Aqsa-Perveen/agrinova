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
import { applyListingReview, photosForServices, serviceDto } from '../services/service.js';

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
  const user = await prisma.user.findUnique({ where: { id: userId } });

  // Sirf providers ki registration hoti hai; baqi par 404.
  if (!user || !PROVIDER_ROLES.includes(user.role)) {
    throw notFound('Account not found.');
  }

  if (user.registrationStatus !== 'pending') {
    throw conflict('This registration was already reviewed.');
  }

  const registrationStatus = decision === 'approved' ? 'approved' : 'rejected';

  const updated = await prisma.$transaction(async (tx) => {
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
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    include: { provider: true, crops: true },
  });

  if (!service) throw notFound('Service not found.');
  if (service.listingStatus !== 'pending') {
    throw conflict('This listing was already reviewed.');
  }

  await prisma.$transaction(async (tx) => {
    await applyListingReview(tx, service, decision, note, adminUser);
  });

  const updated = await prisma.service.findUnique({
    where: { id: service.id },
    include: { provider: true, crops: true },
  });

  const photos = await photosForServices([service.id]);
  return serviceDto(updated, {
    photos: photos.get(service.id) ?? [],
    provider: updated.provider,
  });
}
