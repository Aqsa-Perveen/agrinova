import { db, newId, save } from './db.js';
import { timeAgo } from '../utils/format.js';

export function push(userId, { title, message, type = 'info' }) {
  return db.notifications.insert({ id: newId('nt'), userId, title, message, type, read: false });
}

export function pushMany(userIds, payload) {
  userIds.filter(Boolean).forEach((id) => push(id, payload));
}

export async function listNotifications(userId, { limit = 30 } = {}) {
  return db.notifications
    .where((n) => n.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit)
    .map((n) => ({ ...n, when: timeAgo(n.createdAt) }));
}

export const countUnread = (userId) => db.notifications.where((n) => n.userId === userId && !n.read).length;

export function markAllRead(userId) {
  const rows = db.notifications.where((n) => n.userId === userId && !n.read);
  rows.forEach((n) => { n.read = true; });
  save();
  return true;
}

export function markRead(id) {
  const n = db.notifications.find(id);
  if (n) db.notifications.update(id, { read: true });
  return true;
}

export function clearAll(userId) {
  const remaining = db.notifications.all().filter((n) => n.userId !== userId);
  const rows = db.notifications.all().filter((n) => n.userId === userId);
  rows.forEach((n) => db.notifications.remove(n.id));
  return remaining.length;
}

// --------------------------------------------------------- activity feed
export function pushActivity({ userIds = [], title, message, type = 'info' }) {
  return db.activities.insert({ id: newId('ac'), userIds, title, message, type });
}

export async function listActivities({ userId = null, limit = 8 } = {}) {
  return db.activities
    .where((a) => (userId ? a.userIds.includes(userId) : true))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit)
    .map((a) => ({ ...a, when: timeAgo(a.createdAt) }));
}
