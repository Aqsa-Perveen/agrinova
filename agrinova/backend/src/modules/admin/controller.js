import * as admin from './service.js';

export async function overview(_req, res) {
  res.status(200).json(await admin.getOverview());
}

export async function users(req, res) {
  res.status(200).json(await admin.listUsers(req.validatedQuery));
}

export async function setActive(req, res) {
  res
    .status(200)
    .json(await admin.setUserActive(req.params.id, req.body.active, req.user));
}

export async function registrations(req, res) {
  res.status(200).json(await admin.listRegistrations(req.validatedQuery));
}

export async function reviewRegistration(req, res) {
  res
    .status(200)
    .json(await admin.reviewRegistration(req.params.userId, req.body, req.user));
}

export async function serviceListings(req, res) {
  res.status(200).json(await admin.listServiceListings(req.validatedQuery));
}

export async function reviewServiceListing(req, res) {
  res.status(200).json(await admin.reviewServiceListing(req.params.id, req.body, req.user));
}
