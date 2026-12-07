// Harvest records for a farmer. Validation messages match the backend.
import { request, getAll } from './api.js';
import { kgFor } from '../utils/format.js';
import { cropCategory } from '../config/constants.js';

const num = (value) => Number(value);

export function validateHarvest(data) {
  const errors = {};
  if (!data.crop) errors.crop = 'Choose a crop';
  if (!num(data.quantity) || num(data.quantity) <= 0) errors.quantity = 'Enter a quantity greater than zero';
  if (!data.unit) errors.unit = 'Choose a unit';
  if (!num(data.pricePerUnit) || num(data.pricePerUnit) <= 0) errors.pricePerUnit = 'Enter a price greater than zero';
  if (!data.harvestDate) errors.harvestDate = 'Choose a harvest date';
  if (!data.province) errors.province = 'Choose a province';
  if (!data.district) errors.district = 'Choose a district';
  return errors;
}

// Only the fields the server accepts are sent. Photos arrive as upload URLs.
const bodyFor = (data, { publish } = {}) => ({
  crop: data.crop,
  quantity: num(data.quantity),
  unit: data.unit,
  pricePerUnit: num(data.pricePerUnit),
  harvestDate: data.harvestDate,
  province: data.province,
  district: data.district,
  village: data.village ?? '',
  grade: data.grade ?? 'A',
  description: data.description ?? '',
  photos: data.photos ?? [],
  ...(publish === undefined ? {} : { publish }),
});

export const listHarvestsForFarmer = async () => {
  const rows = await getAll('/harvests/mine');
  return rows.map((h) => ({ ...h, quantityKg: h.quantityKg ?? kgFor(h.quantity, h.unit) }));
};

export const getHarvest = (id) => request(`/harvests/${id}`);

export async function createHarvest(_farmerId, data) {
  const errors = validateHarvest(data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return request('/harvests', {
    method: 'POST',
    body: bodyFor(data, { publish: Boolean(data.publish) }),
  });
}

export async function updateHarvest(id, _farmerId, data) {
  const errors = validateHarvest(data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return request(`/harvests/${id}`, { method: 'PATCH', body: bodyFor(data) });
}

export const deleteHarvest = (id) => request(`/harvests/${id}`, { method: 'DELETE' });

export const publishHarvest = (id) => request(`/harvests/${id}/publish`, { method: 'POST' });

export const unpublishHarvest = (id) => request(`/harvests/${id}/unpublish`, { method: 'POST' });

export const setAvailability = (id, _farmerId, availability) =>
  request(`/harvests/${id}/availability`, { method: 'PATCH', body: { availability } });

export const summaryForFarmer = () => request('/harvests/summary');

export { cropCategory };
