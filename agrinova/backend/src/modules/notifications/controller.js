import * as notifications from './service.js';

export async function list(req, res) {
  res.status(200).json(await notifications.list(req.user.id, req.validatedQuery));
}

export async function unreadCount(req, res) {
  res.status(200).json(await notifications.unreadCount(req.user.id));
}

export async function markRead(req, res) {
  res.status(200).json(await notifications.markRead(req.user.id, req.params.id));
}

export async function markAllRead(req, res) {
  res.status(200).json(await notifications.markAllRead(req.user.id));
}

export async function clearAll(req, res) {
  await notifications.clearAll(req.user.id);
  res.status(204).end();
}

export async function listActivities(req, res) {
  res.status(200).json(await notifications.listActivities(req.user, req.validatedQuery));
}
