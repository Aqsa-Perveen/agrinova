// Storage and transport bookings. The server calculates the final cost.
import { request, getAll } from './api.js';

// Live preview only; the server's numbers are final.
export function estimateCost(kind, service, { quantityKg, durationMonths, distanceKm }) {
  if (kind === 'storage') return Number(quantityKg) * Number(service.pricePerKgPerMonth) * Number(durationMonths || 1);
  return Number(service.baseFee) + Number(service.pricePerKm) * Number(distanceKm || 0);
}

export const listPublicServices = (kind) => getAll('/services', { kind });

export const getService = (id) => request(`/services/${id}`);

export function validateBooking(service, data) {
  const errors = {};
  if (!service) return { service: 'Choose a service' };
  if (!Number(data.quantityKg) || Number(data.quantityKg) <= 0) errors.quantityKg = 'Enter the quantity in kg';
  if (service.kind === 'storage') {
    if (!Number(data.durationMonths) || Number(data.durationMonths) < 1) errors.durationMonths = 'Choose at least one month';
    if (!service.supportedCrops.includes(data.crop)) errors.crop = `This store does not accept ${data.crop}`;
    if (Number(data.quantityKg) > service.availableCapacityKg) errors.quantityKg = `Only ${service.availableCapacityKg.toLocaleString()} kg is free`;
  } else {
    if (!data.pickupLocation) errors.pickupLocation = 'Enter the pickup location';
    if (!data.destination) errors.destination = 'Enter the destination';
    if (!Number(data.distanceKm) || Number(data.distanceKm) <= 0) errors.distanceKm = 'Enter the distance in km';
    if (Number(data.quantityKg) > service.capacityKg) errors.quantityKg = `This vehicle carries up to ${service.capacityKg.toLocaleString()} kg`;
  }
  if (!data.date) errors.date = 'Choose a date';
  return errors;
}

export async function createBooking(_farmerId, data) {
  return request('/bookings', {
    method: 'POST',
    body: {
      serviceId: data.serviceId,
      crop: data.crop,
      quantityKg: Number(data.quantityKg),
      date: data.date,
      durationMonths: data.durationMonths ? Number(data.durationMonths) : undefined,
      pickupLocation: data.pickupLocation || undefined,
      destination: data.destination || undefined,
      distanceKm: data.distanceKm ? Number(data.distanceKm) : undefined,
      sharedPlanKey: data.sharedPlanKey || undefined,
    },
  });
}

// Same endpoint for farmers and providers; the server filters by role.
export const listForFarmer = () => getAll('/bookings/mine');
export const listForProvider = () => getAll('/bookings/mine');

export const getBooking = (id) => request(`/bookings/${id}`);

export const respondToBooking = (id, _providerId, status, note = '') =>
  request(`/bookings/${id}/respond`, { method: 'POST', body: { status, note } });

export const completeBooking = (id) =>
  request(`/bookings/${id}/complete`, { method: 'POST' });

export const cancelBooking = (id) =>
  request(`/bookings/${id}/cancel`, { method: 'POST' });

export function bookingSummary(rows) {
  const by = (s) => rows.filter((b) => b.status === s).length;
  return {
    total: rows.length,
    pending: by('pending'),
    accepted: by('accepted'),
    completed: by('completed'),
    rejected: by('rejected'),
    cancelled: by('cancelled'),
    value: rows.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + (b.estimatedCost ?? 0), 0),
  };
}
