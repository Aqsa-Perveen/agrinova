// Marketplace search, listing detail and the buyer inquiry workflow.
import { request, getAll } from './api.js';
import { CROP_CATEGORIES } from '../config/constants.js';

export async function searchListings(filters = {}) {
  const {
    query = '', crop = '', category = '', province = '', district = '',
    minQuantityKg = '', maxPricePerKg = '', sort = 'newest',
  } = filters;
  const rows = await getAll('/marketplace/listings', {
    q: query,
    crop,
    category,
    province,
    district,
    maxPrice: maxPricePerKg,
    sort,
  });
  // Minimum quantity is not a server filter; the page already filters this.
  return minQuantityKg ? rows.filter((row) => row.quantityKg >= Number(minQuantityKg)) : rows;
}

export const categories = () => CROP_CATEGORIES;

export const getListing = (id) => request(`/marketplace/listings/${id}`);

export const listingsForFarmer = async () => getAll('/harvests/mine');

export const validateInquiry = ({ quantity, offeredPrice }) => {
  const errors = {};
  if (!Number(quantity) || Number(quantity) <= 0) errors.quantity = 'Enter the quantity you want to buy';
  if (!Number(offeredPrice) || Number(offeredPrice) <= 0) errors.offeredPrice = 'Enter your offered price';
  return errors;
};

export async function createInquiry(_buyerId, data) {
  return request('/inquiries', {
    method: 'POST',
    body: {
      harvestId: data.harvestId,
      quantity: Number(data.quantity),
      offeredPrice: Number(data.offeredPrice),
      message: data.message ?? '',
    },
  });
}

// The server knows whether the caller is the farmer or the buyer.
export const listInquiriesForFarmer = () => getAll('/inquiries/mine');
export const listInquiriesForBuyer = () => getAll('/inquiries/mine');

export const respondToInquiry = (inquiryId, _farmerId, { status, reply = '' }) =>
  request(`/inquiries/${inquiryId}/respond`, {
    method: 'PATCH',
    body: { status, reply },
  });

export const withdrawInquiry = (inquiryId) =>
  request(`/inquiries/${inquiryId}/withdraw`, { method: 'POST' });

export const marketplaceStats = () => request('/marketplace/stats');
