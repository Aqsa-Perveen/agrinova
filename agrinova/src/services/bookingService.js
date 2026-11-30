// Storage and transport bookings, including capacity handling.
import { db } from './db.js';
import { push } from './notificationService.js';
import { formatPKR, todayIso } from '../utils/format.js';

const providerOf = (service) => db.users.find(service.providerId);

export function estimateCost(kind, service, { quantityKg, durationMonths, distanceKm }) {
  if (kind === 'storage') return Number(quantityKg) * Number(service.pricePerKgPerMonth) * Number(durationMonths || 1);
  return Number(service.baseFee) + Number(service.pricePerKm) * Number(distanceKm || 0);
}

function publicService(service) {
  const provider = providerOf(service);
  return {
    ...service,
    providerName: provider?.businessName ?? 'Provider',
    providerPhone: provider?.phone ?? '',
    providerDistrict: provider?.district ?? service.district,
  };
}

export async function listPublicServices(kind) {
  return db.services
    .where((s) => s.kind === kind && s.listingStatus === 'approved' && s.availability !== 'unavailable')
    .filter((s) => providerOf(s)?.registrationStatus === 'approved' && providerOf(s)?.active !== false)
    .map(publicService);
}

export async function getService(id) {
  const service = db.services.find(id);
  return service ? publicService(service) : null;
}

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
  else {
    const picked = new Date(`${data.date}T00:00:00`).getTime();
    const today = new Date(`${todayIso()}T00:00:00`).getTime();
    if (picked < today) errors.date = 'Choose today or a future date';
  }
  return errors;
}

export async function createBooking(farmerId, data) {
  const service = db.services.find(data.serviceId);
  if (!service) throw new Error('That service no longer exists.');
  if (service.listingStatus !== 'approved') throw new Error('This service is not approved yet.');
  if (providerOf(service)?.registrationStatus !== 'approved') throw new Error('This provider is not approved yet.');
  const errors = validateBooking(service, data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);

  const farmer = db.users.find(farmerId);
  const quantityKg = Number(data.quantityKg);
  const estimatedCost = estimateCost(service.kind, service, { ...data, quantityKg });
  const booking = db.bookings.insert({
    kind: service.kind,
    serviceId: service.id,
    serviceTitle: service.title,
    providerId: service.providerId,
    farmerId,
    farmerName: farmer?.fullName ?? 'Farmer',
    farmerPhone: farmer?.phone ?? '',
    farmerLocation: `${farmer?.village ?? ''}${farmer?.village && farmer?.district ? ', ' : ''}${farmer?.district ?? ''}`,
    crop: data.crop,
    quantityKg,
    date: data.date,
    durationMonths: service.kind === 'storage' ? Number(data.durationMonths) : null,
    pickupLocation: data.pickupLocation ?? '',
    destination: data.destination ?? '',
    distanceKm: data.distanceKm ? Number(data.distanceKm) : null,
    estimatedCost,
    status: 'pending',
    providerNote: '',
    sharedPlanKey: data.sharedPlanKey ?? null,
  });
  push(service.providerId, {
    title: 'New booking request',
    message: `${farmer?.fullName ?? 'A farmer'} requested ${data.crop} ${service.kind} — ${formatPKR(estimatedCost)}.`,
    type: 'booking',
  });
  push(farmerId, {
    title: 'Booking request sent',
    message: `Your ${service.kind} request for ${service.title} is waiting for the provider.`,
    type: 'booking',
  });
  return { ...booking, serviceTitle: service.title, providerName: providerOf(service)?.businessName ?? '' };
}

// Bookings show the photo their service listing was approved with.
const servicePhotosOf = (serviceId) => db.services.find(serviceId)?.photos ?? [];

const joinFarmer = (b) => {
  const farmer = db.users.find(b.farmerId);
  return {
    ...b,
    farmerName: farmer?.fullName ?? b.farmerName,
    farmerPhone: farmer?.phone ?? b.farmerPhone,
    farmerLocation: farmer?.village ? `${farmer.village}, ${farmer.district}` : b.farmerLocation,
    servicePhotos: servicePhotosOf(b.serviceId),
  };
};

export const listForFarmer = (farmerId) =>
  db.bookings.where((b) => b.farmerId === farmerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((b) => ({ ...b, providerName: db.users.find(b.providerId)?.businessName ?? 'Provider', servicePhotos: servicePhotosOf(b.serviceId) }));

export const listForProvider = (providerId) =>
  db.bookings.where((b) => b.providerId === providerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(joinFarmer);

export const getBooking = (id) => db.bookings.find(id);

export async function respondToBooking(id, providerId, status, note = '') {
  const booking = db.bookings.find(id);
  if (!booking) throw new Error('Booking not found.');
  if (booking.providerId !== providerId) throw new Error('This booking belongs to another provider.');
  if (booking.status !== 'pending') throw new Error('This request was already handled.');
  if (!['accepted', 'rejected'].includes(status)) throw new Error('Unknown action.');
  if (status === 'rejected' && !String(note).trim()) throw new Error('Please give the farmer a reason for rejecting.');

  const service = db.services.find(booking.serviceId);
  if (status === 'accepted' && booking.kind === 'storage' && service) {
    if (booking.quantityKg > service.availableCapacityKg) throw new Error('Not enough free capacity for this booking any more.');
    db.services.update(service.id, { availableCapacityKg: service.availableCapacityKg - booking.quantityKg });
  }
  const updated = db.bookings.update(id, { status, providerNote: note, respondedAt: new Date().toISOString() });
  push(booking.farmerId, {
    title: status === 'accepted' ? 'Booking accepted' : 'Booking rejected',
    message: status === 'accepted'
      ? `${db.users.find(providerId)?.businessName ?? 'The provider'} accepted your ${booking.kind} booking for ${booking.crop}.`
      : `${db.users.find(providerId)?.businessName ?? 'The provider'} rejected your booking. ${note}`,
    type: 'booking',
  });
  return updated;
}

export async function completeBooking(id, providerId) {
  const booking = db.bookings.find(id);
  if (!booking) throw new Error('Booking not found.');
  if (booking.providerId !== providerId) throw new Error('This booking belongs to another provider.');
  if (booking.status !== 'accepted') throw new Error('Only accepted bookings can be completed.');
  const service = db.services.find(booking.serviceId);
  if (booking.kind === 'storage' && service) {
    db.services.update(service.id, { availableCapacityKg: Math.min(service.capacityKg, service.availableCapacityKg + booking.quantityKg) });
  }
  const updated = db.bookings.update(id, { status: 'completed', completedAt: new Date().toISOString() });
  push(booking.farmerId, {
    title: 'Booking completed',
    message: `${booking.serviceTitle} marked your booking as completed.`,
    type: 'booking',
  });
  return updated;
}

export async function cancelBooking(id, farmerId) {
  const booking = db.bookings.find(id);
  if (!booking) throw new Error('Booking not found.');
  if (booking.farmerId !== farmerId) throw new Error('This booking belongs to another farmer.');
  if (!['pending', 'accepted'].includes(booking.status)) throw new Error('This booking cannot be cancelled now.');
  const service = db.services.find(booking.serviceId);
  if (booking.status === 'accepted' && booking.kind === 'storage' && service) {
    db.services.update(service.id, { availableCapacityKg: Math.min(service.capacityKg, service.availableCapacityKg + booking.quantityKg) });
  }
  const updated = db.bookings.update(id, { status: 'cancelled', cancelledAt: new Date().toISOString() });
  push(booking.providerId, {
    title: 'Booking cancelled',
    message: `${booking.farmerName} cancelled the ${booking.kind} booking for ${booking.crop}.`,
    type: 'booking',
  });
  return updated;
}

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
