// Shared logistics: groups of nearby farmers with the same crop.
//
// The grouping and the plan key are computed on the server (stable key from the
// harvest ids), so responses survive a refresh and reach the other farmers.
import { request } from './api.js';
import { createBooking } from './bookingService.js';

const plansOf = async (path) => {
  const data = await request(path);
  return data?.items ?? [];
};

export const computePlans = () => plansOf('/shared-logistics/plans');
export const listForFarmer = () => plansOf('/shared-logistics/plans');
export const listPlansForAdmin = () => plansOf('/admin/shared-logistics');

export async function respondToPlan(_farmerId, planKey, status) {
  const response = status === 'declined' ? 'declined' : 'accepted';
  return request(`/shared-logistics/plans/${encodeURIComponent(planKey)}/respond`, {
    method: 'POST',
    body: { response },
  });
}

export async function bookMyShare(_farmerId, planKey) {
  const plans = await computePlans();
  const plan = plans.find((p) => p.planKey === planKey);
  if (!plan) throw new Error('This plan is no longer available.');
  if (plan.responses?.[_farmerId] !== 'accepted') throw new Error('Accept the shared plan first.');
  if (!plan.transport) throw new Error('No transport service is available for this group right now.');
  const mine = plan.transport.perFarmer?.find((p) => p.farmerId === _farmerId);
  if (!mine) throw new Error('You are not part of this group.');

  return createBooking(_farmerId, {
    serviceId: plan.transport.service.id,
    crop: plan.crop,
    quantityKg: mine.quantityKg,
    date: plan.earliestDate,
    pickupLocation: mine.district,
    destination: 'Nearest wholesale market',
    distanceKm: 120,
    sharedPlanKey: planKey,
  });
}
