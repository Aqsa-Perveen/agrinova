import * as services from './service.js';

export async function list(req, res) {
  res.status(200).json(await services.listForFarmer(req.validatedQuery));
}

export async function listMine(req, res) {
  res.status(200).json(await services.listMine(req.user.id, req.validatedQuery));
}

export async function stats(req, res) {
  res.status(200).json(await services.providerStats(req.user.id));
}

export async function detail(req, res) {
  res.status(200).json(await services.getService(req.params.id, req.user));
}

export async function create(req, res) {
  res.status(201).json(await services.createService(req.user, req.body));
}

export async function update(req, res) {
  res.status(200).json(await services.updateService(req.params.id, req.user, req.body));
}

export async function remove(req, res) {
  await services.deleteService(req.params.id, req.user);
  res.status(204).end();
}

export async function toggle(req, res) {
  res.status(200).json(await services.toggleAvailability(req.params.id, req.user));
}
