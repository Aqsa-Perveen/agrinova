import * as reportsService from '../reports/service.js';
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

export async function harvests(req, res) {
  res.status(200).json(await admin.listHarvests(req.validatedQuery));
}

export async function takeDownHarvest(req, res) {
  res
    .status(200)
    .json(await admin.takeDownHarvest(req.params.id, req.body, req.user));
}

export async function bookings(req, res) {
  res.status(200).json(await admin.listBookings(req.validatedQuery));
}

export async function inquiries(req, res) {
  res.status(200).json(await admin.listInquiries(req.validatedQuery));
}

export async function sharedLogistics(_req, res) {
  res.status(200).json(await admin.listSharedLogistics());
}

export async function activities(req, res) {
  res.status(200).json(await admin.listActivities(req.validatedQuery));
}

export async function reports(req, res) {
  res.status(200).json(await reportsService.listReports(req.validatedQuery));
}

export async function reviewReport(req, res) {
  res
    .status(200)
    .json(await reportsService.reviewReport(req.params.id, req.body, req.user));
}
