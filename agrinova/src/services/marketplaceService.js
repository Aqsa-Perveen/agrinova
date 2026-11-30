// Marketplace search + the buyer inquiry workflow.
import { db } from './db.js';
import { kgFor } from '../utils/format.js';
import { cropCategory, CROP_CATEGORIES } from '../config/constants.js';
import { push } from './notificationService.js';

const farmerOf = (harvest) => db.users.find(harvest.farmerId);

const decorate = (h) => {
  const farmer = farmerOf(h);
  const quantityKg = kgFor(h.quantity, h.unit);
  return {
    ...h,
    quantityKg,
    pricePerKg: quantityKg ? (h.pricePerUnit * h.quantity) / quantityKg : 0,
    farmerName: farmer?.fullName ?? 'Farmer',
    farmerVillage: farmer?.village ?? h.village,
    farmerProvince: farmer?.province ?? h.province,
    farmerDistrict: farmer?.district ?? h.district,
    farmerExperience: farmer?.experienceYears ?? null,
    farmerId: h.farmerId,
  };
};

const visible = () => db.harvests.where((h) => {
  const farmer = farmerOf(h);
  return h.listingStatus === 'published' && h.availability === 'available' && farmer && farmer.active !== false;
});

export async function searchListings(filters = {}) {
  const {
    query = '', crop = '', category = '', province = '', district = '',
    minQuantityKg = '', maxPricePerKg = '', sort = 'newest',
  } = filters;
  const q = String(query).trim().toLowerCase();
  let rows = visible().map(decorate);
  if (q) {
    rows = rows.filter((l) => [l.crop, l.farmerName, l.village, l.district, l.province, l.description]
      .filter(Boolean).some((v) => String(v).toLowerCase().includes(q)));
  }
  if (crop) rows = rows.filter((l) => l.crop === crop);
  if (category) rows = rows.filter((l) => cropCategory(l.crop) === category);
  if (province) rows = rows.filter((l) => l.province === province);
  if (district) rows = rows.filter((l) => l.district === district);
  if (minQuantityKg) rows = rows.filter((l) => l.quantityKg >= Number(minQuantityKg));
  if (maxPricePerKg) rows = rows.filter((l) => l.pricePerKg <= Number(maxPricePerKg));

  const sorters = {
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    priceAsc: (a, b) => a.pricePerKg - b.pricePerKg,
    priceDesc: (a, b) => b.pricePerKg - a.pricePerKg,
    quantityDesc: (a, b) => b.quantityKg - a.quantityKg,
    harvestSoon: (a, b) => new Date(a.harvestDate) - new Date(b.harvestDate),
  };
  return rows.sort(sorters[sort] ?? sorters.newest);
}

export const categories = () => CROP_CATEGORIES;

export async function getListing(id, viewer) {
  const harvest = db.harvests.find(id);
  if (!harvest) return null;
  const listing = decorate(harvest);
  const farmer = farmerOf(harvest);
  const acceptedInquiry = viewer
    ? db.inquiries.where((q) => q.harvestId === id && q.buyerId === viewer.id && q.status === 'accepted')[0]
    : null;
  const canSeeContact = Boolean(viewer && (viewer.id === harvest.farmerId || viewer.role === 'admin' || acceptedInquiry));
  return {
    ...listing,
    farmer: {
      id: farmer?.id,
      fullName: canSeeContact ? farmer?.fullName : `${farmer?.fullName?.split(' ')[0] ?? 'Farmer'} (sign in to contact)`,
      phone: canSeeContact ? farmer?.phone : null,
      village: farmer?.village,
      district: farmer?.district,
      province: farmer?.province,
      experienceYears: farmer?.experienceYears,
      memberSince: farmer?.createdAt,
    },
    viewerHasAcceptedInquiry: Boolean(acceptedInquiry),
    similar: visible().filter((h) => h.id !== id && h.crop === harvest.crop).slice(0, 4).map(decorate),
  };
}

export const listingsForFarmer = (farmerId) => db.harvests.where((h) => h.farmerId === farmerId).map(decorate);

// ------------------------------------------------------------------ inquiries
export function validateInquiry({ quantity, offeredPrice }) {
  const errors = {};
  if (!Number(quantity) || Number(quantity) <= 0) errors.quantity = 'Enter the quantity you want to buy';
  if (!Number(offeredPrice) || Number(offeredPrice) <= 0) errors.offeredPrice = 'Enter your offered price';
  return errors;
}

export async function createInquiry(buyerId, data) {
  const buyer = db.users.find(buyerId);
  if (!buyer || buyer.role !== 'buyer') throw new Error('Only buyers can send inquiries.');
  const harvest = db.harvests.find(data.harvestId);
  if (!harvest) throw new Error('That listing no longer exists.');
  if (harvest.listingStatus !== 'published') throw new Error('This listing is not open for inquiries.');
  if (Number(data.quantity) > Number(harvest.quantity)) throw new Error(`Only ${harvest.quantity} ${harvest.unit} are available.`);
  const duplicate = db.inquiries.where((q) => q.harvestId === harvest.id && q.buyerId === buyerId && q.status === 'pending').length;
  if (duplicate) throw new Error('You already have a pending inquiry for this listing.');
  const errors = validateInquiry(data);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);

  const inquiry = db.inquiries.insert({
    harvestId: harvest.id,
    crop: harvest.crop,
    farmerId: harvest.farmerId,
    buyerId,
    buyerName: buyer.fullName,
    buyerBusiness: buyer.businessName ?? '',
    quantity: Number(data.quantity),
    offeredPrice: Number(data.offeredPrice),
    message: data.message ?? '',
    status: 'pending',
    reply: '',
    buyerPhone: '',
  });
  push(harvest.farmerId, {
    title: 'Buyer inquiry received',
    message: `${buyer.businessName || buyer.fullName} offered PKR ${Number(data.offeredPrice).toLocaleString()} for ${data.quantity} ${harvest.unit} of ${harvest.crop}.`,
    type: 'inquiry',
  });
  return inquiry;
}

const withHarvest = (inq) => {
  const harvest = db.harvests.find(inq.harvestId);
  return { ...inq, harvest, farmerName: db.users.find(inq.farmerId)?.fullName ?? 'Farmer' };
};

export async function listInquiriesForFarmer(farmerId) {
  return db.inquiries.where((q) => q.farmerId === farmerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(withHarvest);
}

export async function listInquiriesForBuyer(buyerId) {
  return db.inquiries.where((q) => q.buyerId === buyerId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(withHarvest);
}

export async function respondToInquiry(inquiryId, farmerId, { status, reply = '' }) {
  const inquiry = db.inquiries.find(inquiryId);
  if (!inquiry) throw new Error('Inquiry not found.');
  if (inquiry.farmerId !== farmerId) throw new Error('This inquiry belongs to another farmer.');
  if (inquiry.status !== 'pending') throw new Error('This inquiry was already answered.');
  const buyer = db.users.find(inquiry.buyerId);
  const farmer = db.users.find(farmerId);
  const patch = { status, reply, answeredAt: new Date().toISOString() };
  if (status === 'accepted') {
    patch.buyerPhone = buyer?.phone ?? '';
    patch.farmerPhone = farmer?.phone ?? '';
    const harvest = db.harvests.find(inquiry.harvestId);
    if (harvest) db.harvests.update(harvest.id, { availability: 'reserved' });
  }
  const updated = db.inquiries.update(inquiryId, patch);
  push(inquiry.buyerId, {
    title: status === 'accepted' ? 'Farmer accepted your inquiry' : 'Farmer declined your inquiry',
    message: status === 'accepted'
      ? `${farmer?.fullName} accepted your offer for ${inquiry.crop}. Contact: ${farmer?.phone ?? 'see listing'}.`
      : `${farmer?.fullName} declined your offer for ${inquiry.crop}.`,
    type: 'inquiry',
  });
  return withHarvest(updated);
}

export async function withdrawInquiry(inquiryId, buyerId) {
  const inquiry = db.inquiries.find(inquiryId);
  if (!inquiry) throw new Error('Inquiry not found.');
  if (inquiry.buyerId !== buyerId) throw new Error('This inquiry belongs to another buyer.');
  if (inquiry.status !== 'pending') throw new Error('Only pending inquiries can be withdrawn.');
  return withHarvest(db.inquiries.update(inquiryId, { status: 'withdrawn' }));
}

export const marketplaceStats = () => {
  const rows = visible().map(decorate);
  const totalKg = rows.reduce((s, r) => s + r.quantityKg, 0);
  return {
    listings: rows.length,
    totalKg,
    farmers: new Set(rows.map((r) => r.farmerId)).size,
    districts: new Set(rows.map((r) => r.district)).size,
    avgPrice: rows.length ? rows.reduce((s, r) => s + r.pricePerKg, 0) / rows.length : 0,
  };
};
