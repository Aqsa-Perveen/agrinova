// Controllers sirf request se values nikaal kar service ko dete hain. Asli
// logic service.js mein hai, taake test karna aasaan rahe.

import * as authService from './service.js';

export async function register(req, res) {
  const session = await authService.register(req.params.role, req.body, req, res);
  res.status(201).json(session);
}

export async function login(req, res) {
  const session = await authService.login(req.body, req, res);
  res.status(200).json(session);
}

export async function refresh(req, res) {
  const session = await authService.refresh(req, res);
  res.status(200).json(session);
}

export async function logout(req, res) {
  await authService.logout(req, res);
  res.status(204).end();
}

export async function me(req, res) {
  res.status(200).json(await authService.me(req.user));
}

export async function changePassword(req, res) {
  await authService.changePassword(req.user, req.body.currentPassword, req.body.newPassword);
  res.status(204).end();
}
