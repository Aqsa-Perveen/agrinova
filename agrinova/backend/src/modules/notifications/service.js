// Notifications aur activity feed padhna. Banane ka kaam `lib/notify.js`
// karta hai (har action ke transaction ke andar), is liye yahan sirf read,
// read-mark aur clear hai — frontend ke `push`/`pushMany` server par khatam.

import { prisma } from '../../db/prisma.js';
import { notFound } from '../../lib/errors.js';

const notificationDto = (row) => ({
  id: row.id,
  title: row.title,
  message: row.message,
  type: row.type,
  // Frontend `read` par chalta hai; dono bhej dete hain.
  read: row.isRead,
  isRead: row.isRead,
  createdAt: row.createdAt,
});

const activityDto = (row) => ({
  id: row.id,
  title: row.title,
  message: row.message,
  type: row.type,
  createdAt: row.createdAt,
});

export async function list(userId, { page, pageSize }) {
  const where = { userId };

  const [total, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items: rows.map(notificationDto), page, pageSize, total };
}

export async function unreadCount(userId) {
  const count = await prisma.notification.count({ where: { userId, isRead: false } });
  return { unread: count };
}

export async function markRead(userId, id) {
  const result = await prisma.notification.updateMany({
    where: { id, userId },
    data: { isRead: true },
  });

  if (result.count === 0) throw notFound('Notification not found.');
  return { id, read: true };
}

export async function markAllRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  return { updated: result.count };
}

export async function clearAll(userId) {
  const result = await prisma.notification.deleteMany({ where: { userId } });
  return { deleted: result.count };
}

// Admin ko platform bhar ki activity dikhti hai, baqi ko sirf apni.
export async function listActivities(user, { page, pageSize }) {
  const where =
    user.role === 'admin' ? {} : { users: { some: { userId: user.id } } };

  const [total, rows] = await Promise.all([
    prisma.activity.count({ where }),
    prisma.activity.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { items: rows.map(activityDto), page, pageSize, total };
}
