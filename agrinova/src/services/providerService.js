// Provider registration (level 1 approval) and service listings (level 2 approval).
import { db } from './db.js';
import { push, pushActivity } from './notificationService.js';
import { photosFrom } from '../utils/photos.js';

const kindOf = (role) => (role === 'storage_provider' ? 'storage' : role === 'transport_provider' ? 'transport' : null);

export const getProvider = (id) => {
  const user = db.users.find(id);
  return user ? { ...user, password: undefined } : null;
};

export const listServices = ({ providerId = null, kind = null } = {}) =>
  db.services
    .where((s) => (!providerId || s.providerId === providerId) && (!kind || s.kind === kind))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

const providerApproved = (providerId) => {
  const provider = db.users.find(providerId);
  if (!provider) throw new Error('Provider account not found.');
  if (provider.registrationStatus !== 'approved') throw new Error('Your registration must be approved before adding services.');
  return provider;
};

export function validateService(kind, data) {
  const errors = {};
  if (!data.title?.trim()) errors.title = 'Enter a service title';
  if (!data.province) errors.province = 'Choose a province';
  if (!data.district) errors.district = 'Choose a district';
  if (kind === 'storage') {
    if (!data.storageType) errors.storageType = 'Choose a storage type';
    if (!Number(data.capacityKg) || Number(data.capacityKg) <= 0) errors.capacityKg = 'Enter total capacity';
    if (Number(data.availableCapacityKg) < 0 || Number(data.availableCapacityKg) > Number(data.capacityKg)) errors.availableCapacityKg = 'Available capacity cannot exceed total capacity';
    if (!Number(data.pricePerKgPerMonth) || Number(data.pricePerKgPerMonth) <= 0) errors.pricePerKgPerMonth = 'Enter a monthly price';
    if (!data.supportedCrops?.length) errors.supportedCrops = 'Choose at least one crop';
  } else {
    if (!data.vehicleType) errors.vehicleType = 'Choose a vehicle type';
    if (!Number(data.capacityKg) || Number(data.capacityKg) <= 0) errors.capacityKg = 'Enter vehicle capacity';
    if (!Number(data.baseFee) || Number(data.baseFee) < 0) errors.baseFee = 'Enter a base fee';
    if (!Number(data.pricePerKm) || Number(data.pricePerKm) <= 0) errors.pricePerKm = 'Enter a price per km';
    if (!data.transportTypes?.length) errors.transportTypes = 'Choose at least one transport type';
    if (!data.serviceAreas?.length) errors.serviceAreas = 'Choose at least one service area';
  }
  return errors;
}

export async function createService(providerId, data) {
  const provider = providerApproved(providerId);
  const kind = kindOf(provider.role);
  const errors = validateService(kind, data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  const service = db.services.insert({
    providerId,
    kind,
    title: data.title.trim(),
    storageType: kind === 'storage' ? data.storageType : null,
    vehicleType: kind === 'transport' ? data.vehicleType : null,
    province: data.province,
    district: data.district,
    capacityKg: Number(data.capacityKg),
    availableCapacityKg: kind === 'storage' ? Number(data.availableCapacityKg ?? data.capacityKg) : null,
    pricePerKgPerMonth: kind === 'storage' ? Number(data.pricePerKgPerMonth) : null,
    baseFee: kind === 'transport' ? Number(data.baseFee) : null,
    pricePerKm: kind === 'transport' ? Number(data.pricePerKm) : null,
    supportedCrops: kind === 'storage' ? data.supportedCrops ?? [] : [],
    facilities: kind === 'storage' ? data.facilities ?? [] : [],
    transportTypes: kind === 'transport' ? data.transportTypes ?? [] : [],
    serviceAreas: kind === 'transport' ? data.serviceAreas ?? [] : [],
    description: data.description ?? '',
    photos: photosFrom(data.photos),
    listingStatus: 'pending',
    availability: 'available',
    adminNote: '',
  });
  db.users.where((u) => u.role === 'admin').forEach((admin) => push(admin.id, {
    title: 'New listing awaiting approval',
    message: `${provider.businessName} submitted “${service.title}”.`,
    type: 'admin',
  }));
  return service;
}

export async function updateService(serviceId, providerId, data) {
  const service = db.services.find(serviceId);
  if (!service) throw new Error('Service not found.');
  if (service.providerId !== providerId) throw new Error('You can only edit your own services.');
  const kind = service.kind;
  const errors = validateService(kind, data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return db.services.update(serviceId, {
    title: data.title.trim(),
    storageType: kind === 'storage' ? data.storageType : null,
    vehicleType: kind === 'transport' ? data.vehicleType : null,
    province: data.province,
    district: data.district,
    capacityKg: Number(data.capacityKg),
    availableCapacityKg: kind === 'storage' ? Number(data.availableCapacityKg) : null,
    pricePerKgPerMonth: kind === 'storage' ? Number(data.pricePerKgPerMonth) : null,
    baseFee: kind === 'transport' ? Number(data.baseFee) : null,
    pricePerKm: kind === 'transport' ? Number(data.pricePerKm) : null,
    supportedCrops: data.supportedCrops ?? service.supportedCrops,
    facilities: data.facilities ?? service.facilities,
    transportTypes: data.transportTypes ?? service.transportTypes,
    serviceAreas: data.serviceAreas ?? service.serviceAreas,
    description: data.description ?? '',
    photos: photosFrom(data.photos ?? service.photos),
    // Any edit has to be approved again.
    listingStatus: 'pending',
    adminNote: '',
  });
}

export async function deleteService(serviceId, providerId) {
  const service = db.services.find(serviceId);
  if (!service) throw new Error('Service not found.');
  if (service.providerId !== providerId) throw new Error('You can only delete your own services.');
  const open = db.bookings.where((b) => b.serviceId === serviceId && ['pending', 'accepted'].includes(b.status)).length;
  if (open) throw new Error('This service has open bookings. Complete or cancel them first.');
  return db.services.remove(serviceId);
}

export async function toggleAvailability(serviceId, providerId) {
  const service = db.services.find(serviceId);
  if (!service) throw new Error('Service not found.');
  if (service.providerId !== providerId) throw new Error('You can only change your own services.');
  if (service.listingStatus !== 'approved') throw new Error('Only approved services can be paused.');
  return db.services.update(serviceId, { availability: service.availability === 'unavailable' ? 'available' : 'unavailable' });
}

// ---------------------------------------------------------------- admin side
export async function reviewProviderRegistration(userId, decision, note, adminId) {
  const user = db.users.find(userId);
  if (!user) throw new Error('Account not found.');
  const registrationStatus = decision === 'approved' ? 'approved' : 'rejected';
  db.users.update(userId, { registrationStatus, registrationNote: note ?? '' });
  push(userId, {
    title: `Registration ${registrationStatus}`,
    message: decision === 'approved' ? 'Your provider registration is approved. You can now submit service listings.' : `Your registration was rejected. ${note ?? ''}`,
    type: 'account',
  });
  pushActivity({ userIds: [adminId, userId], title: `Provider registration ${registrationStatus}`, message: `${user.businessName || user.fullName} was ${registrationStatus}.`, type: 'user' });
  return true;
}

export async function reviewService(serviceId, decision, note, adminId) {
  const service = db.services.find(serviceId);
  if (!service) throw new Error('Service not found.');
  const listingStatus = decision === 'approved' ? 'approved' : 'rejected';
  db.services.update(serviceId, { listingStatus, adminNote: note ?? '' });
  push(service.providerId, {
    title: `Listing ${listingStatus}`,
    message: `“${service.title}” was ${listingStatus} by an administrator.${note ? ' Note: ' + note : ''}`,
    type: 'service',
  });
  pushActivity({ userIds: [adminId, service.providerId], title: `Service listing ${listingStatus}`, message: `“${service.title}” was ${listingStatus}.`, type: 'service' });
  return true;
}

export function providerStats(providerId) {
  const services = listServices({ providerId });
  const bookings = db.bookings.where((b) => b.providerId === providerId);
  const live = services.filter((s) => s.listingStatus === 'approved' && s.availability === 'available');
  return {
    services: services.length,
    live: live.length,
    pendingListings: services.filter((s) => s.listingStatus === 'pending').length,
    capacity: live.reduce((s, x) => s + (x.availableCapacityKg ?? x.capacityKg ?? 0), 0),
    pendingBookings: bookings.filter((b) => b.status === 'pending').length,
    acceptedBookings: bookings.filter((b) => b.status === 'accepted').length,
    completedBookings: bookings.filter((b) => b.status === 'completed').length,
    earnings: bookings.filter((b) => ['accepted', 'completed'].includes(b.status)).reduce((s, b) => s + b.estimatedCost, 0),
  };
}
