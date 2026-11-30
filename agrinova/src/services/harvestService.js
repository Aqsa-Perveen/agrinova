import { db } from './db.js';
import { kgFor } from '../utils/format.js';
import { push } from './notificationService.js';
import { cropCategory } from '../config/constants.js';
import { photosFrom } from '../utils/photos.js';

const num = (value) => Number(value);

function assertOwnership(harvest, farmerId) {
  if (!harvest) throw new Error('Harvest not found.');
  if (harvest.farmerId !== farmerId) throw new Error('You can only change your own harvests.');
}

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

export const listHarvestsForFarmer = (farmerId) =>
  db.harvests.where((h) => h.farmerId === farmerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((h) => ({ ...h, quantityKg: kgFor(h.quantity, h.unit) }));

export const getHarvest = (id) => db.harvests.find(id);

export async function createHarvest(farmerId, data) {
  const errors = validateHarvest(data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  const quantity = num(data.quantity);
  const published = Boolean(data.publish);
  const harvest = db.harvests.insert({
    farmerId,
    crop: data.crop,
    category: cropCategory(data.crop),
    quantity,
    unit: data.unit,
    quantityKg: kgFor(quantity, data.unit),
    pricePerUnit: num(data.pricePerUnit),
    harvestDate: data.harvestDate,
    province: data.province,
    district: data.district,
    village: data.village ?? '',
    grade: data.grade ?? 'A',
    description: data.description ?? '',
    photos: photosFrom(data.photos),
    listingStatus: published ? 'published' : 'draft',
    availability: 'available',
  });
  if (published) {
    push(farmerId, { title: 'Harvest published', message: `Your ${harvest.crop} listing is now visible to buyers.`, type: 'market' });
  }
  return harvest;
}

export async function updateHarvest(id, farmerId, data) {
  const harvest = db.harvests.find(id);
  assertOwnership(harvest, farmerId);
  const merged = { ...harvest, ...data };
  const errors = validateHarvest(merged);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return db.harvests.update(id, {
    crop: merged.crop,
    category: cropCategory(merged.crop),
    quantity: num(merged.quantity),
    unit: merged.unit,
    quantityKg: kgFor(merged.quantity, merged.unit),
    pricePerUnit: num(merged.pricePerUnit),
    harvestDate: merged.harvestDate,
    province: merged.province,
    district: merged.district,
    village: merged.village ?? '',
    grade: merged.grade ?? 'A',
    description: merged.description ?? '',
    photos: photosFrom(merged.photos),
  });
}

export async function deleteHarvest(id, farmerId) {
  const harvest = db.harvests.find(id);
  assertOwnership(harvest, farmerId);
  if (db.bookings.where((b) => b.harvestId === id && ['pending', 'accepted'].includes(b.status)).length) {
    throw new Error('This harvest is still used by an open booking.');
  }
  return db.harvests.remove(id);
}

export async function publishHarvest(id, farmerId) {
  const harvest = db.harvests.find(id);
  assertOwnership(harvest, farmerId);
  return db.harvests.update(id, { listingStatus: 'published', availability: 'available' });
}

export async function unpublishHarvest(id, farmerId) {
  const harvest = db.harvests.find(id);
  assertOwnership(harvest, farmerId);
  return db.harvests.update(id, { listingStatus: 'draft' });
}

export async function setAvailability(id, farmerId, availability) {
  const harvest = db.harvests.find(id);
  assertOwnership(harvest, farmerId);
  return db.harvests.update(id, { availability, listingStatus: availability === 'sold' ? 'sold' : harvest.listingStatus });
}

export const summaryForFarmer = (farmerId) => {
  const rows = listHarvestsForFarmer(farmerId);
  return {
    total: rows.length,
    published: rows.filter((h) => h.listingStatus === 'published').length,
    drafts: rows.filter((h) => h.listingStatus === 'draft').length,
    sold: rows.filter((h) => h.listingStatus === 'sold').length,
    totalKg: rows.reduce((sum, h) => sum + h.quantityKg, 0),
  };
};
