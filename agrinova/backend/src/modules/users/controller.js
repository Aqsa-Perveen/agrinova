import * as usersService from './service.js';

export async function updateMe(req, res) {
  const user = await usersService.updateProfile(req.user, req.body);
  res.status(200).json({ user });
}

export async function getPreferences(req, res) {
  const preferences = await usersService.getPreferences(req.user.id);
  res.status(200).json({ preferences });
}

export async function updatePreferences(req, res) {
  const preferences = await usersService.savePreferences(req.user.id, req.body);
  res.status(200).json({ preferences });
}
