// Harvests ka asli kaam: banana, badalna, mitana, publish/unpublish aur
// availability. Har function pehle check karta hai ke harvest usi farmer ki hai.

import { prisma } from '../../db/prisma.js';
import { cropCategory, kgFor } from '../../lib/catalog.js';
import { conflict, forbidden, notFound } from '../../lib/errors.js';

const num = (value) => (value == null ? null : Number(value));

const pricePerKgOf = (harvest) => {
  const quantityKg = Number(harvest.quantityKg);
  if (!quantityKg) return 0;
  return (Number(harvest.pricePerUnit) * Number(harvest.quantity)) / quantityKg;
};

export const harvestDto = (harvest, photos = []) => ({
  id: harvest.id,
  farmerId: harvest.farmerId,
  crop: harvest.crop,
  category: harvest.category,
  quantity: num(harvest.quantity),
  unit: harvest.unit,
  quantityKg: num(harvest.quantityKg),
  pricePerUnit: num(harvest.pricePerUnit),
  pricePerKg: pricePerKgOf(harvest),
  harvestDate: harvest.harvestDate.toISOString().slice(0, 10),
  province: harvest.province,
  district: harvest.district,
  village: harvest.village ?? '',
  grade: harvest.grade ?? 'A',
  description: harvest.description ?? '',
  photos,
  listingStatus: harvest.listingStatus,
  availability: harvest.availability,
  adminNote: harvest.adminNote ?? null,
  createdAt: harvest.createdAt,
  updatedAt: harvest.updatedAt,
});

// Ek hi query mein kai harvests ki photos (Image table se).
export async function photosFor(harvestIds, tx = prisma) {
  if (!harvestIds.length) return new Map();

  const rows = await tx.image.findMany({
    where: { ownerType: 'harvest', ownerId: { in: harvestIds } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });

  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.ownerId)) map.set(row.ownerId, []);
    map.get(row.ownerId).push(row.url);
  }
  return map;
}

async function replacePhotos(tx, harvestId, urls) {
  await tx.image.deleteMany({ where: { ownerType: 'harvest', ownerId: harvestId } });
  if (!urls.length) return;
  await tx.image.createMany({
    data: urls.map((url, index) => ({
      ownerType: 'harvest',
      ownerId: harvestId,
      url,
      position: index,
      isCover: index === 0,
    })),
  });
}

const ownHarvest = async (id, farmerId) => {
  const harvest = await prisma.harvest.findFirst({ where: { id, farmerId } });
  if (!harvest) throw notFound('Harvest not found.');
  return harvest;
};

export async function listMine(farmerId, { page, pageSize }) {
  const where = { farmerId };
  const [total, rows] = await Promise.all([
    prisma.harvest.count({ where }),
    prisma.harvest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosFor(rows.map((row) => row.id));
  return {
    items: rows.map((row) => harvestDto(row, photos.get(row.id) ?? [])),
    page,
    pageSize,
    total,
  };
}

export async function summary(farmerId) {
  const rows = await prisma.harvest.groupBy({
    by: ['listingStatus'],
    where: { farmerId },
    _count: { _all: true },
    _sum: { quantityKg: true },
  });

  const countOf = (status) =>
    Number(rows.find((row) => row.listingStatus === status)?._count._all ?? 0);

  const published = countOf('published');
  const drafts = countOf('draft');
  const sold = countOf('sold');

  return {
    total: published + drafts + sold,
    published,
    drafts,
    sold,
    totalKg: rows.reduce((sum, row) => sum + Number(row._sum.quantityKg ?? 0), 0),
  };
}

export async function getOne(id, user) {
  const harvest = await prisma.harvest.findUnique({ where: { id } });
  if (!harvest) throw notFound('Harvest not found.');

  const isOwner = harvest.farmerId === user.id;
  if (!isOwner && user.role !== 'admin') {
    throw notFound('Harvest not found.');
  }

  const photos = await photosFor([harvest.id]);
  return harvestDto(harvest, photos.get(harvest.id) ?? []);
}

export async function createHarvest(farmer, data) {
  if (farmer.role !== 'farmer') {
    throw forbidden('Only farmers can add harvests.');
  }

  const quantityKg = kgFor(data.quantity, data.unit);
  const publish = Boolean(data.publish);

  const harvest = await prisma.$transaction(async (tx) => {
    const created = await tx.harvest.create({
      data: {
        farmerId: farmer.id,
        crop: data.crop,
        category: cropCategory(data.crop),
        quantity: data.quantity,
        unit: data.unit,
        quantityKg,
        pricePerUnit: data.pricePerUnit,
        harvestDate: new Date(`${data.harvestDate}T00:00:00.000Z`),
        province: data.province,
        district: data.district,
        village: data.village || null,
        grade: data.grade,
        description: data.description || null,
        listingStatus: publish ? 'published' : 'draft',
        availability: 'available',
      },
    });

    await replacePhotos(tx, created.id, data.photos);
    return created;
  });

  return harvestDto(harvest, data.photos);
}

export async function updateHarvest(id, farmer, data) {
  const harvest = await ownHarvest(id, farmer.id);

  const quantity = data.quantity ?? Number(harvest.quantity);
  const unit = data.unit ?? harvest.unit;
  const crop = data.crop ?? harvest.crop;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.harvest.update({
      where: { id: harvest.id },
      data: {
        crop,
        category: cropCategory(crop),
        ...(data.quantity !== undefined ? { quantity } : {}),
        ...(data.unit !== undefined ? { unit } : {}),
        ...(data.quantity !== undefined || data.unit !== undefined
          ? { quantityKg: kgFor(quantity, unit) }
          : {}),
        ...(data.pricePerUnit !== undefined ? { pricePerUnit: data.pricePerUnit } : {}),
        ...(data.harvestDate !== undefined
          ? { harvestDate: new Date(`${data.harvestDate}T00:00:00.000Z`) }
          : {}),
        ...(data.province !== undefined ? { province: data.province } : {}),
        ...(data.district !== undefined ? { district: data.district } : {}),
        ...(data.village !== undefined ? { village: data.village || null } : {}),
        ...(data.grade !== undefined ? { grade: data.grade } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
      },
    });

    if (data.photos !== undefined) await replacePhotos(tx, harvest.id, data.photos);
    return row;
  });

  const photos = await photosFor([updated.id]);
  return harvestDto(updated, photos.get(updated.id) ?? []);
}

export async function deleteHarvest(id, farmer) {
  const harvest = await ownHarvest(id, farmer.id);

  const openInquiries = await prisma.inquiry.count({
    where: { harvestId: id, status: { in: ['pending', 'accepted'] } },
  });
  if (openInquiries > 0) {
    throw conflict('This harvest still has an open inquiry. Answer or cancel it first.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.image.deleteMany({ where: { ownerType: 'harvest', ownerId: id } });
    await tx.harvest.delete({ where: { id: harvest.id } });
  });

  return null;
}

export async function publishHarvest(id, farmer) {
  const harvest = await ownHarvest(id, farmer.id);

  if (harvest.listingStatus === 'published') return harvestDto(harvest);
  if (harvest.listingStatus !== 'draft') {
    throw conflict('Only a draft harvest can be published.');
  }

  const updated = await prisma.harvest.update({
    where: { id },
    data: { listingStatus: 'published', availability: 'available' },
  });
  return harvestDto(updated);
}

export async function unpublishHarvest(id, farmer) {
  const harvest = await ownHarvest(id, farmer.id);

  if (harvest.listingStatus === 'draft') return harvestDto(harvest);
  if (harvest.listingStatus !== 'published') {
    throw conflict('Only a published harvest can be moved back to draft.');
  }

  const updated = await prisma.harvest.update({
    where: { id },
    data: { listingStatus: 'draft' },
  });
  return harvestDto(updated);
}

// available <-> reserved, aur dono se sold. sold se wapas nahi.
const ALLOWED_AVAILABILITY = {
  available: ['reserved', 'sold'],
  reserved: ['available', 'sold'],
  sold: [],
};

export async function setAvailability(id, farmer, availability) {
  const harvest = await ownHarvest(id, farmer.id);

  if (!ALLOWED_AVAILABILITY[harvest.availability].includes(availability)) {
    throw conflict(`A ${harvest.availability} harvest cannot become ${availability}.`);
  }

  const updated = await prisma.harvest.update({
    where: { id },
    data: {
      availability,
      ...(availability === 'sold' ? { listingStatus: 'sold' } : {}),
    },
  });

  return harvestDto(updated);
}
