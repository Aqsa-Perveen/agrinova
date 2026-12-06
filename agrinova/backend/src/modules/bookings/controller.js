import * as bookings from './service.js';

export async function estimate(req, res) {
  res.status(200).json(await bookings.estimate(req.user, req.validatedQuery));
}

export async function create(req, res) {
  res.status(201).json(await bookings.createBooking(req.user, req.body));
}

export async function listMine(req, res) {
  res.status(200).json(await bookings.listMine(req.user, req.validatedQuery));
}

export async function respond(req, res) {
  res
    .status(200)
    .json(await bookings.respondToBooking(req.params.id, req.user, req.body));
}

export async function complete(req, res) {
  res.status(200).json(await bookings.completeBooking(req.params.id, req.user));
}

export async function cancel(req, res) {
  res.status(200).json(await bookings.cancelBooking(req.params.id, req.user));
}
