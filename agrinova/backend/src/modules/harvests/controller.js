import * as harvests from './service.js';

export async function listMine(req, res) {
  res.status(200).json(await harvests.listMine(req.user.id, req.validatedQuery));
}

export async function summary(req, res) {
  res.status(200).json(await harvests.summary(req.user.id));
}

export async function getOne(req, res) {
  res.status(200).json(await harvests.getOne(req.params.id, req.user));
}

export async function create(req, res) {
  res.status(201).json(await harvests.createHarvest(req.user, req.body));
}

export async function update(req, res) {
  res.status(200).json(await harvests.updateHarvest(req.params.id, req.user, req.body));
}

export async function remove(req, res) {
  await harvests.deleteHarvest(req.params.id, req.user);
  res.status(204).end();
}

export async function publish(req, res) {
  res.status(200).json(await harvests.publishHarvest(req.params.id, req.user));
}

export async function unpublish(req, res) {
  res.status(200).json(await harvests.unpublishHarvest(req.params.id, req.user));
}

export async function availability(req, res) {
  res
    .status(200)
    .json(await harvests.setAvailability(req.params.id, req.user, req.body.availability));
}
