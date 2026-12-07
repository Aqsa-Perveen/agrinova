// Provider listings (two-level approval) and the admin review actions.
import { request, getAll } from './api.js';
import { getCurrentUser } from './authService.js';

export const getProvider = async () => getCurrentUser();

export async function listServices({ providerId = null, kind = null } = {}) {
  if (providerId) return getAll('/services/mine');
  return getAll('/services', { kind });
}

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

// `kind` is decided by the server from the account role, so it is not sent.
const bodyFor = (data) => ({
  title: data.title,
  province: data.province,
  district: data.district,
  capacityKg: Number(data.capacityKg),
  storageType: data.storageType,
  availableCapacityKg: data.availableCapacityKg === undefined || data.availableCapacityKg === ''
    ? undefined : Number(data.availableCapacityKg),
  pricePerKgPerMonth: data.pricePerKgPerMonth === undefined || data.pricePerKgPerMonth === ''
    ? undefined : Number(data.pricePerKgPerMonth),
  vehicleType: data.vehicleType,
  baseFee: data.baseFee === undefined || data.baseFee === '' ? undefined : Number(data.baseFee),
  pricePerKm: data.pricePerKm === undefined || data.pricePerKm === ''
    ? undefined : Number(data.pricePerKm),
  supportedCrops: data.supportedCrops ?? [],
  facilities: data.facilities ?? [],
  transportTypes: data.transportTypes ?? [],
  serviceAreas: data.serviceAreas ?? [],
  description: data.description ?? '',
  photos: data.photos ?? [],
});

export async function createService(_providerId, data) {
  return request('/services', { method: 'POST', body: bodyFor(data) });
}

export async function updateService(serviceId, _providerId, data) {
  return request(`/services/${serviceId}`, { method: 'PATCH', body: bodyFor(data) });
}

export const deleteService = (serviceId) => request(`/services/${serviceId}`, { method: 'DELETE' });

export const toggleAvailability = (serviceId) =>
  request(`/services/${serviceId}/toggle-availability`, { method: 'POST' });

export const providerStats = () => request('/provider/stats');

// ---------------------------------------------------------------- admin side
export const reviewProviderRegistration = (userId, decision, note) =>
  request(`/admin/registrations/${userId}/review`, {
    method: 'POST',
    body: { decision, note: note ?? '' },
  });

export const reviewService = (serviceId, decision, note) =>
  request(`/admin/service-listings/${serviceId}/review`, {
    method: 'POST',
    body: { decision, note: note ?? '' },
  });
