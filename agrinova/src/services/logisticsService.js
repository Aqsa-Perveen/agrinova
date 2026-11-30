// Shared logistics: finds nearby farmers with the same crop and shows how much
// they would save by booking one truck together. Nothing is booked automatically.
import { db } from './db.js';
import { kgFor } from '../utils/format.js';
import { distanceKm } from '../data/locations.js';
import { push } from './notificationService.js';
import { createBooking } from './bookingService.js';

const PLAN_KEY = 'agrinova.planResponses';
const NEARBY_KM = 70;

const readResponses = () => {
  try { return JSON.parse(localStorage.getItem(PLAN_KEY)) ?? {}; } catch { return {}; }
};
const writeResponses = (value) => localStorage.setItem(PLAN_KEY, JSON.stringify(value));

const approvedTransport = () => db.services.where((s) => {
  const provider = db.users.find(s.providerId);
  return s.kind === 'transport' && s.listingStatus === 'approved' && s.availability !== 'unavailable'
    && provider?.registrationStatus === 'approved' && provider?.active !== false;
});

const approvedStorage = () => db.services.where((s) => {
  const provider = db.users.find(s.providerId);
  return s.kind === 'storage' && s.listingStatus === 'approved' && s.availability !== 'unavailable'
    && provider?.registrationStatus === 'approved' && provider?.active !== false;
});

export function computePlans({ tripDistanceKm = 120 } = {}) {
  const harvests = db.harvests.where((h) => h.listingStatus === 'published' && h.availability === 'available')
    .map((h) => {
      const farmer = db.users.find(h.farmerId);
      return {
        ...h,
        quantityKg: kgFor(h.quantity, h.unit),
        farmerName: farmer?.fullName ?? 'Farmer',
        farmerPhone: farmer?.phone ?? '',
        farmerActive: farmer?.active !== false,
      };
    })
    .filter((h) => h.farmerActive);

  const clusters = [];
  for (const harvest of harvests) {
    let placed = false;
    for (const cluster of clusters) {
      if (cluster.crop !== harvest.crop) continue;
      const near = distanceKm(cluster.district, harvest.district) <= NEARBY_KM;
      if (!near || cluster.participants.some((p) => p.farmerId === harvest.farmerId)) continue;
      cluster.participants.push({
        farmerId: harvest.farmerId,
        farmerName: harvest.farmerName,
        village: harvest.village,
        district: harvest.district,
        quantityKg: harvest.quantityKg,
        harvestId: harvest.id,
        harvestDate: harvest.harvestDate,
        phone: harvest.farmerPhone,
      });
      placed = true;
      break;
    }
    if (!placed) {
      clusters.push({
        crop: harvest.crop,
        district: harvest.district,
        province: harvest.province,
        participants: [{
          farmerId: harvest.farmerId,
          farmerName: harvest.farmerName,
          village: harvest.village,
          district: harvest.district,
          quantityKg: harvest.quantityKg,
          harvestId: harvest.id,
          harvestDate: harvest.harvestDate,
          phone: harvest.farmerPhone,
        }],
      });
    }
  }

  const transports = approvedTransport();
  const storages = approvedStorage();
  const responses = readResponses();

  return clusters
    .filter((c) => c.participants.length >= 2)
    .map((cluster, index) => {
      const totalKg = cluster.participants.reduce((s, p) => s + p.quantityKg, 0);
      const fitting = transports.filter((t) => t.capacityKg >= totalKg)
        .sort((a, b) => (a.baseFee + a.pricePerKm * tripDistanceKm) - (b.baseFee + b.pricePerKm * tripDistanceKm));
      const service = fitting[0] ?? transports.sort((a, b) => b.capacityKg - a.capacityKg)[0] ?? null;
      const trips = service ? Math.ceil(totalKg / service.capacityKg) : 0;
      const totalCost = service ? (service.baseFee + service.pricePerKm * tripDistanceKm) * trips : 0;
      const individualTotal = service
        ? cluster.participants.reduce((sum, p) => sum + service.baseFee + service.pricePerKm * tripDistanceKm, 0)
        : 0;
      const perFarmer = service
        ? cluster.participants.map((p) => ({
            ...p,
            contribution: Math.round((p.quantityKg / totalKg) * totalCost),
          }))
        : [];
      const storage = storages
        .filter((s) => s.supportedCrops.includes(cluster.crop) && s.availableCapacityKg >= totalKg)
        .sort((a, b) => a.pricePerKgPerMonth - b.pricePerKgPerMonth)[0] ?? null;
      const planKey = `${cluster.crop}-${cluster.district}-${index}`;
      const accepted = cluster.participants.filter((p) => responses[planKey]?.[p.farmerId] === 'accepted');
      const earliestDate = cluster.participants.map((p) => p.harvestDate).sort()[0];
      return {
        planKey,
        crop: cluster.crop,
        district: cluster.district,
        province: cluster.province,
        participants: cluster.participants,
        totalKg,
        earliestDate,
        acceptedCount: accepted.length,
        allAccepted: accepted.length === cluster.participants.length,
        responses: responses[planKey] ?? {},
        transport: service ? {
          service,
          providerName: db.users.find(service.providerId)?.businessName ?? 'Provider',
          trips,
          totalCost,
          individualTotal,
          saving: Math.max(0, individualTotal - totalCost),
          perFarmer,
        } : null,
        storage: storage ? {
          service: storage,
          providerName: db.users.find(storage.providerId)?.businessName ?? 'Provider',
          monthlyCost: Math.round(totalKg * storage.pricePerKgPerMonth),
        } : null,
      };
    });
}

export const listForFarmer = (farmerId) => computePlans().filter((p) => p.participants.some((x) => x.farmerId === farmerId));

export async function respondToPlan(farmerId, planKey, status) {
  const plans = computePlans();
  const plan = plans.find((p) => p.planKey === planKey);
  if (!plan) throw new Error('This plan is no longer available.');
  const participant = plan.participants.find((p) => p.farmerId === farmerId);
  if (!participant) throw new Error('You are not part of this group.');
  const responses = readResponses();
  responses[planKey] = { ...(responses[planKey] ?? {}), [farmerId]: status };
  writeResponses(responses);
  if (status === 'accepted') {
    plan.participants.filter((p) => p.farmerId !== farmerId).forEach((p) => push(p.farmerId, {
      title: 'A neighbour joined your shared plan',
      message: `${participant.farmerName} agreed to share the ${plan.crop} truck from ${plan.district}.`,
      type: 'logistics',
    }));
  }
  return true;
}

export async function bookMyShare(farmerId, planKey) {
  const plan = computePlans().find((p) => p.planKey === planKey);
  if (!plan) throw new Error('This plan is no longer available.');
  const responses = readResponses();
  if (responses[planKey]?.[farmerId] !== 'accepted') throw new Error('Accept the shared plan first.');
  if (!plan.transport) throw new Error('No transport service is available for this group right now.');
  const mine = plan.transport.perFarmer.find((p) => p.farmerId === farmerId);
  if (!mine) throw new Error('You are not part of this group.');
  const already = db.bookings.where((b) => b.sharedPlanKey === planKey && b.farmerId === farmerId).length;
  if (already) throw new Error('You already booked your share of this plan.');
  return createBooking(farmerId, {
    kind: 'transport',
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
