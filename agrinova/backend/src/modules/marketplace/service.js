// Marketplace search, listing detail aur public stats. Sirf wohi harvests
// dikhti hain jo published + available hain aur jinka farmer active hai.

import { prisma } from '../../db/prisma.js';
import { CROPS } from '../../lib/catalog.js';
import { notFound } from '../../lib/errors.js';
import { publicHarvestWhere } from '../../lib/visibility.js';
import { photosFor } from '../harvests/service.js';

const num = (value) => Number(value ?? 0);

const decorate = (harvest, farmer, photos = []) => {
  const quantityKg = num(harvest.quantityKg);
  const pricePerKg = quantityKg
    ? (num(harvest.pricePerUnit) * num(harvest.quantity)) / quantityKg
    : 0;

  return {
    id: harvest.id,
    farmerId: harvest.farmerId,
    crop: harvest.crop,
    category: harvest.category,
    quantity: num(harvest.quantity),
    unit: harvest.unit,
    quantityKg,
    pricePerUnit: num(harvest.pricePerUnit),
    pricePerKg,
    harvestDate: harvest.harvestDate.toISOString().slice(0, 10),
    province: harvest.province,
    district: harvest.district,
    village: harvest.village ?? '',
    grade: harvest.grade ?? 'A',
    description: harvest.description ?? '',
    photos,
    listingStatus: harvest.listingStatus,
    availability: harvest.availability,
    createdAt: harvest.createdAt,
    farmerName: farmer?.fullName ?? 'Farmer',
    farmerVillage: farmer?.village ?? harvest.village ?? '',
    farmerProvince: farmer?.province ?? harvest.province,
    farmerDistrict: farmer?.district ?? harvest.district,
    farmerExperience: farmer?.experienceYears ?? null,
  };
};

// Rule ek hi jagah (lib/visibility.js) — services aur bookings bhi wohi use karte hain.
const visibleWhere = publicHarvestWhere;

const SORTERS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  priceAsc: (a, b) => a.pricePerKg - b.pricePerKg,
  priceDesc: (a, b) => b.pricePerKg - a.pricePerKg,
  quantityDesc: (a, b) => b.quantityKg - a.quantityKg,
  harvestSoon: (a, b) => new Date(a.harvestDate) - new Date(b.harvestDate),
};

export async function searchListings(filters) {
  const { q = '', crop = '', category = '', province = '', district = '' } = filters;

  const where = visibleWhere();
  if (crop) where.crop = crop;
  if (province) where.province = province;
  if (district) where.district = district;
  if (category) {
    where.crop = { in: CROPS.filter((item) => item.category === category).map((item) => item.name) };
  }

  const rows = await prisma.harvest.findMany({
    where,
    include: { farmer: true },
    orderBy: { createdAt: 'desc' },
  });

  const photos = await photosFor(rows.map((row) => row.id));
  let items = rows.map((row) => decorate(row, row.farmer, photos.get(row.id) ?? []));

  // Text search aur price filters JavaScript mein, kyunke price per kg
  // database ka column nahi (quantity aur unit se banta hai).
  const needle = String(q).trim().toLowerCase();
  if (needle) {
    items = items.filter((item) =>
      [item.crop, item.farmerName, item.village, item.district, item.province, item.description]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }

  if (filters.minPrice !== undefined) {
    items = items.filter((item) => item.pricePerKg >= filters.minPrice);
  }
  if (filters.maxPrice !== undefined) {
    items = items.filter((item) => item.pricePerKg <= filters.maxPrice);
  }

  items.sort(SORTERS[filters.sort] ?? SORTERS.newest);

  const total = items.length;
  const start = (filters.page - 1) * filters.pageSize;
  return {
    items: items.slice(start, start + filters.pageSize),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
  };
}

export async function getListing(id, viewer) {
  const harvest = await prisma.harvest.findUnique({
    where: { id },
    include: { farmer: true },
  });

  if (!harvest) throw notFound('Listing not found.');

  const isOwner = viewer?.id === harvest.farmerId;
  const isAdmin = viewer?.role === 'admin';
  const acceptedInquiry = viewer
    ? await prisma.inquiry.findFirst({
        where: { harvestId: id, buyerId: viewer.id, status: 'accepted' },
      })
    : null;

  // Same rule as the search list (lib/visibility.js): a suspended farmer's
  // listing is hidden everywhere, including its direct detail page.
  const isPublic =
    harvest.listingStatus === 'published' &&
    harvest.availability === 'available' &&
    harvest.farmer?.active !== false;

  if (!isPublic && !isOwner && !isAdmin && !acceptedInquiry) {
    throw notFound('Listing not found.');
  }

  // Contact (poora naam aur phone) sirf owner, admin ya accepted buyer ko.
  const canSeeContact = isOwner || isAdmin || Boolean(acceptedInquiry);
  const farmer = harvest.farmer;
  const firstName = farmer?.fullName?.split(' ')[0] ?? 'Farmer';

  const photos = await photosFor([harvest.id]);

  const similarRows = await prisma.harvest.findMany({
    where: { ...visibleWhere(), crop: harvest.crop, id: { not: harvest.id } },
    include: { farmer: true },
    orderBy: { createdAt: 'desc' },
    take: 4,
  });
  const similarPhotos = await photosFor(similarRows.map((row) => row.id));

  return {
    ...decorate(harvest, farmer, photos.get(harvest.id) ?? []),
    farmer: {
      id: farmer?.id,
      fullName: canSeeContact ? farmer?.fullName : `${firstName} (sign in to contact)`,
      phone: canSeeContact ? farmer?.phone : null,
      village: farmer?.village,
      district: farmer?.district,
      province: farmer?.province,
      experienceYears: farmer?.experienceYears,
      memberSince: farmer?.createdAt,
    },
    viewerHasAcceptedInquiry: Boolean(acceptedInquiry),
    similar: similarRows.map((row) => decorate(row, row.farmer, similarPhotos.get(row.id) ?? [])),
  };
}

export async function marketplaceStats() {
  const rows = await prisma.harvest.findMany({ where: visibleWhere() });
  const items = rows.map((row) => decorate(row, null));

  const totalKg = items.reduce((sum, item) => sum + item.quantityKg, 0);
  const avgPrice = items.length
    ? items.reduce((sum, item) => sum + item.pricePerKg, 0) / items.length
    : 0;

  return {
    listings: items.length,
    totalKg,
    farmers: new Set(items.map((item) => item.farmerId)).size,
    districts: new Set(items.map((item) => item.district)).size,
    avgPrice,
  };
}
