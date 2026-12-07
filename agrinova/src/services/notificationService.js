// Notifications and the activity feed are created by the server inside each
// action's transaction. The browser only reads, marks read and clears.
import { request, getAll } from './api.js';
import { timeAgo } from '../utils/format.js';

const withWhen = (row) => ({ ...row, when: timeAgo(row.createdAt) });

export async function listNotifications(_userId, { limit = 30 } = {}) {
  const rows = await getAll('/notifications');
  return rows.slice(0, limit).map(withWhen);
}

export async function countUnread(_userId) {
  const data = await request('/notifications/unread-count');
  return data.unread ?? 0;
}

export const markAllRead = () => request('/notifications/read-all', { method: 'POST' });

export const markRead = (id) => request(`/notifications/${id}/read`, { method: 'POST' });

export const clearAll = () => request('/notifications', { method: 'DELETE' });

export async function listActivities({ userId = null, limit = 8 } = {}) {
  const rows = await getAll('/activities');
  return rows.slice(0, limit).map(withWhen);
}
