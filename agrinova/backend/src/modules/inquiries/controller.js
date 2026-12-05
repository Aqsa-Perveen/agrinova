import * as inquiries from './service.js';

export async function create(req, res) {
  res.status(201).json(await inquiries.createInquiry(req.user, req.body));
}

export async function listMine(req, res) {
  res.status(200).json(await inquiries.listMine(req.user, req.validatedQuery));
}

export async function respond(req, res) {
  res
    .status(200)
    .json(await inquiries.respondToInquiry(req.params.id, req.user, req.body));
}

export async function withdraw(req, res) {
  res.status(200).json(await inquiries.withdrawInquiry(req.params.id, req.user));
}
