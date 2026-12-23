// Buyer inquiries: bhejna, dekhna, jawab dena aur wapas lena.
//
// Do nazuk baatein:
// 1. Ek buyer ki ek harvest par sirf ek `pending` inquiry. MySQL mein partial
//    unique index nahi hota, is liye harvest row ko transaction mein lock kar
//    ke check karte hain (`SELECT ... FOR UPDATE`). Isse do parallel clicks se
//    bhi duplicate nahi banta.
// 2. Accept karte hi harvest `reserved` ho jati hai aur dono phone numbers
//    inquiry mein copy ho jate hain — tab hi dono party ek doosre ko contact
//    kar sakti hai.

import { prisma } from '../../db/prisma.js';
import { conflict, notFound, validationFailed } from '../../lib/errors.js';
import { logActivity, notify } from '../../lib/notify.js';
import { photosFor } from '../harvests/service.js';

const num = (value) => Number(value ?? 0);

const money = (value) => num(value).toLocaleString('en-US');

export const inquiryDto = (inquiry, photos = []) => {
  const harvest = inquiry.harvest;
  const buyer = inquiry.buyer;
  const farmer = inquiry.farmer;

  return {
    id: inquiry.id,
    harvestId: inquiry.harvestId,
    farmerId: inquiry.farmerId,
    buyerId: inquiry.buyerId,
    quantity: num(inquiry.quantity),
    offeredPrice: num(inquiry.offeredPrice),
    message: inquiry.message ?? '',
    status: inquiry.status,
    reply: inquiry.reply ?? '',
    // Phone sirf accepted inquiry par bharte hain, warna hamesha null.
    buyerPhone: inquiry.buyerPhone ?? null,
    farmerPhone: inquiry.farmerPhone ?? null,
    answeredAt: inquiry.answeredAt,
    createdAt: inquiry.createdAt,
    updatedAt: inquiry.updatedAt,

    // Frontend ke `withHarvest` jaisa: crop aur naam copy nahi, join se.
    crop: harvest?.crop ?? '',
    unit: harvest?.unit ?? 'kg',
    buyerName: buyer?.fullName ?? 'Buyer',
    buyerBusiness: buyer?.businessName ?? '',
    farmerName: farmer?.fullName ?? 'Farmer',
    harvest: harvest
      ? {
          id: harvest.id,
          crop: harvest.crop,
          quantity: num(harvest.quantity),
          unit: harvest.unit,
          quantityKg: num(harvest.quantityKg),
          pricePerUnit: num(harvest.pricePerUnit),
          province: harvest.province,
          district: harvest.district,
          availability: harvest.availability,
          photos,
        }
      : null,
  };
};

const include = { harvest: true, buyer: true, farmer: true };

// Harvest row lock — duplicate pending inquiry ka asli guard.
async function lockHarvest(tx, harvestId) {
  const rows = await tx.$queryRaw`SELECT id FROM harvests WHERE id = ${harvestId} FOR UPDATE`;
  if (!rows.length) throw notFound('That listing no longer exists.');
}

export async function createInquiry(buyer, data) {
  const inquiry = await prisma.$transaction(async (tx) => {
    await lockHarvest(tx, data.harvestId);

    const harvest = await tx.harvest.findUnique({
      where: { id: data.harvestId },
      include: { farmer: true },
    });

    if (
      harvest.listingStatus !== 'published' ||
      harvest.availability === 'sold' ||
      harvest.farmer?.active === false
    ) {
      throw conflict('This listing is not open for inquiries.');
    }

    if (num(data.quantity) > num(harvest.quantity)) {
      throw validationFailed({
        quantity: `Only ${num(harvest.quantity)} ${harvest.unit} are available.`,
      });
    }

    const duplicate = await tx.inquiry.count({
      where: { harvestId: harvest.id, buyerId: buyer.id, status: 'pending' },
    });
    if (duplicate > 0) {
      throw conflict('You already have a pending inquiry for this listing.');
    }

    const created = await tx.inquiry.create({
      data: {
        harvestId: harvest.id,
        farmerId: harvest.farmerId,
        buyerId: buyer.id,
        quantity: data.quantity,
        offeredPrice: data.offeredPrice,
        message: data.message ?? '',
        status: 'pending',
      },
    });

    // Notification aur activity usi transaction mein, taake dono ya koi nahi.
    await notify(tx, [harvest.farmerId], {
      title: 'Buyer inquiry received',
      message: `${buyer.businessName || buyer.fullName} offered PKR ${money(
        data.offeredPrice,
      )} for ${num(data.quantity)} ${harvest.unit} of ${harvest.crop}.`,
      type: 'inquiry',
    });

    await logActivity(tx, [harvest.farmerId, buyer.id], {
      title: 'Buyer inquiry received',
      message: `${buyer.businessName || buyer.fullName} sent an inquiry for ${num(
        data.quantity,
      )} ${harvest.unit} of ${harvest.crop}.`,
      type: 'inquiry',
    });

    return tx.inquiry.findUnique({ where: { id: created.id }, include });
  });

  const photos = await photosFor([inquiry.harvestId]);
  return inquiryDto(inquiry, photos.get(inquiry.harvestId) ?? []);
}

export async function listMine(user, { page, pageSize, status }) {
  const where = {
    ...(user.role === 'farmer' ? { farmerId: user.id } : { buyerId: user.id }),
    ...(status ? { status } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.inquiry.count({ where }),
    prisma.inquiry.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const photos = await photosFor([...new Set(rows.map((row) => row.harvestId))]);

  return {
    items: rows.map((row) => inquiryDto(row, photos.get(row.harvestId) ?? [])),
    page,
    pageSize,
    total,
  };
}

async function lockInquiry(tx, id) {
  const rows = await tx.$queryRaw`SELECT id FROM inquiries WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw notFound('Inquiry not found.');
}

export async function respondToInquiry(id, farmer, { status, reply }) {
  const inquiry = await prisma.$transaction(async (tx) => {
    await lockInquiry(tx, id);

    const row = await tx.inquiry.findUnique({ where: { id }, include });

    // Kisi aur farmer ki inquiry par 404 — taake pata na chale ke woh maujood hai.
    if (row.farmerId !== farmer.id) throw notFound('Inquiry not found.');
    if (row.status !== 'pending') throw conflict('This inquiry was already answered.');

    const patch = {
      status,
      reply: reply || '',
      answeredAt: new Date(),
    };

    if (status === 'accepted') {
      if (row.harvest.availability === 'sold') {
        throw conflict('This harvest is already sold.');
      }

      // Dono phone numbers sirf ab copy hote hain.
      patch.buyerPhone = row.buyer?.phone ?? null;
      patch.farmerPhone = farmer.phone ?? null;

      if (row.harvest.availability === 'available') {
        await tx.harvest.update({
          where: { id: row.harvestId },
          data: { availability: 'reserved' },
        });
      }
    }

    const updated = await tx.inquiry.update({ where: { id }, data: patch, include });

    await notify(tx, [row.buyerId], {
      title: status === 'accepted' ? 'Farmer accepted your inquiry' : 'Farmer declined your inquiry',
      message:
        status === 'accepted'
          ? `${row.farmer.fullName} accepted your offer for ${row.harvest.crop}. Contact: ${
              farmer.phone ?? 'see listing'
            }.`
          : `${row.farmer.fullName} declined your offer for ${row.harvest.crop}.`,
      type: 'inquiry',
    });

    await logActivity(tx, [row.buyerId, row.farmerId], {
      title: status === 'accepted' ? 'Inquiry accepted' : 'Inquiry declined',
      message:
        status === 'accepted'
          ? `${row.farmer.fullName} accepted ${row.buyer.fullName}'s inquiry for ${row.harvest.crop}.`
          : `${row.farmer.fullName} declined ${row.buyer.fullName}'s inquiry for ${row.harvest.crop}.`,
      type: 'inquiry',
    });

    return updated;
  });

  const photos = await photosFor([inquiry.harvestId]);
  return inquiryDto(inquiry, photos.get(inquiry.harvestId) ?? []);
}

export async function withdrawInquiry(id, buyer) {
  const inquiry = await prisma.$transaction(async (tx) => {
    await lockInquiry(tx, id);

    const row = await tx.inquiry.findUnique({ where: { id }, include });
    if (row.buyerId !== buyer.id) throw notFound('Inquiry not found.');
    if (row.status !== 'pending') {
      throw conflict('Only pending inquiries can be withdrawn.');
    }

    const updated = await tx.inquiry.update({
      where: { id },
      data: { status: 'withdrawn' },
      include,
    });

    await logActivity(tx, [row.buyerId, row.farmerId], {
      title: 'Inquiry withdrawn',
      message: `${row.buyer.fullName} withdrew their inquiry for ${row.harvest.crop}.`,
      type: 'inquiry',
    });

    return updated;
  });

  const photos = await photosFor([inquiry.harvestId]);
  return inquiryDto(inquiry, photos.get(inquiry.harvestId) ?? []);
}
