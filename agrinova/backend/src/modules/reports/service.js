// Reports (shikayat): koi bhi logged-in user harvest, service ya user ki
// shikayat kar sakta hai. Admin `open` report par faisla karta hai — sirf
// `resolved` ya `dismissed`, aur dobara faisla nahi hota (409).
//
// Frontend ke adminService.createReport/reviewReport ke wahi messages aur
// wahi notifications, aur sab kuch usi transaction mein.

import { prisma } from '../../db/prisma.js';
import { conflict, notFound } from '../../lib/errors.js';
import { logActivity, notify, notifyAdmins } from '../../lib/notify.js';

const TARGET_TYPES = ['harvest', 'service', 'user'];

// Report kis cheez par hai — label aur malik ka naam.
async function describeTargets(rows) {
  const idsBy = { harvest: [], service: [], user: [] };
  for (const row of rows) {
    if (idsBy[row.targetType]) idsBy[row.targetType].push(row.targetId);
  }

  const [harvests, services, users] = await Promise.all([
    idsBy.harvest.length
      ? prisma.harvest.findMany({
          where: { id: { in: idsBy.harvest } },
          include: { farmer: true },
        })
      : [],
    idsBy.service.length
      ? prisma.service.findMany({
          where: { id: { in: idsBy.service } },
          include: { provider: true },
        })
      : [],
    idsBy.user.length
      ? prisma.user.findMany({ where: { id: { in: idsBy.user } } })
      : [],
  ]);

  const harvestMap = new Map(harvests.map((row) => [row.id, row]));
  const serviceMap = new Map(services.map((row) => [row.id, row]));
  const userMap = new Map(users.map((row) => [row.id, row]));

  return { harvestMap, serviceMap, userMap };
}

function targetInfo(row, maps) {
  if (row.targetType === 'harvest') {
    const harvest = maps.harvestMap.get(row.targetId);
    return {
      targetLabel: harvest?.crop ?? row.targetId,
      targetOwner: harvest?.farmer?.fullName ?? '—',
    };
  }
  if (row.targetType === 'service') {
    const service = maps.serviceMap.get(row.targetId);
    return {
      targetLabel: service?.title ?? row.targetId,
      targetOwner:
        service?.provider?.businessName || service?.provider?.fullName || '—',
    };
  }
  const user = maps.userMap.get(row.targetId);
  return {
    targetLabel: user?.fullName ?? row.targetId,
    targetOwner: user?.fullName ?? '—',
  };
}

function reportDto(row, info) {
  return {
    id: row.id,
    reporterId: row.reporterId,
    reporterName: row.reporter?.fullName ?? 'User',
    targetType: row.targetType,
    targetId: row.targetId,
    targetLabel: info?.targetLabel ?? row.targetId,
    targetOwner: info?.targetOwner ?? '—',
    reason: row.reason,
    status: row.status,
    adminNote: row.adminNote ?? '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function createReport(reporter, { targetType, targetId, reason }) {
  const targetRows = [{ targetType, targetId }];
  const maps = await describeTargets(targetRows);
  const exists =
    (targetType === 'harvest' && maps.harvestMap.has(targetId)) ||
    (targetType === 'service' && maps.serviceMap.has(targetId)) ||
    (targetType === 'user' && maps.userMap.has(targetId));

  if (!exists) throw notFound('That item no longer exists.');

  const report = await prisma.$transaction(async (tx) => {
    const created = await tx.report.create({
      data: {
        reporterId: reporter.id,
        targetType,
        targetId,
        reason,
        status: 'open',
      },
    });

    await notifyAdmins(tx, {
      title: 'New marketplace report',
      message: `A ${targetType} was reported: ${reason.slice(0, 70)}…`,
      type: 'admin',
    });

    const admins = await tx.user.findMany({
      where: { role: 'admin', active: true },
      select: { id: true },
    });

    await logActivity(tx, [...admins.map((admin) => admin.id), reporter.id], {
      title: 'Report submitted',
      message: `${reporter.fullName} reported a ${targetType}: ${reason.slice(0, 70)}…`,
      type: 'admin',
    });

    return created;
  });

  const info = targetInfo(report, maps);
  return reportDto({ ...report, reporter }, info);
}

// Admin list — open reports pehle, phir naye.
export async function listReports({ page, pageSize, status }) {
  const where = status ? { status } : {};

  const [total, rows] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      include: { reporter: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const ordered = rows.sort((a, b) => {
    const rank = (row) => (row.status === 'open' ? 0 : 1);
    return rank(a) - rank(b) || new Date(b.createdAt) - new Date(a.createdAt);
  });

  const start = (page - 1) * pageSize;
  const pageRows = ordered.slice(start, start + pageSize);
  const maps = await describeTargets(pageRows);

  return {
    items: pageRows.map((row) => reportDto(row, targetInfo(row, maps))),
    page,
    pageSize,
    total,
  };
}

export async function reviewReport(id, { status, note }, adminUser) {
  const updated = await prisma.$transaction(async (tx) => {
    // Lock the row first, then check its status inside the transaction: two
    // admins clicking at the same moment cannot both review the same report.
    const locked = await tx.$queryRaw`SELECT id FROM reports WHERE id = ${id} FOR UPDATE`;
    if (!locked.length) throw notFound('Report not found.');

    const existing = await tx.report.findUnique({
      where: { id },
      include: { reporter: true },
    });

    if (!existing) throw notFound('Report not found.');
    if (existing.status !== 'open') {
      throw conflict('This report was already reviewed.');
    }

    const row = await tx.report.update({
      where: { id },
      data: { status, adminNote: note || '' },
      include: { reporter: true },
    });

    await notify(tx, [existing.reporterId], {
      title: `Report ${status}`,
      message: `Your report was reviewed by AgriNova support.${note ? ` ${note}` : ''}`,
      type: 'admin',
    });

    await logActivity(tx, [adminUser.id, existing.reporterId], {
      title: `Report ${status}`,
      message: `A ${existing.targetType} report was marked ${status}.`,
      type: 'admin',
    });

    return row;
  });


  const maps = await describeTargets([updated]);
  return reportDto(updated, targetInfo(updated, maps));
}

export { TARGET_TYPES };
