// Shared logistics: qareeb ke farmers jo ek hi crop rakhte hain, unhe mila kar
// ek gaari ka kharcha bantne ka plan banata hai. Kuch bhi khud book nahi hota.
//
// Plan frontend ke `logisticsService.computePlans` ka server version hai:
// - sirf published + available harvests (aur active farmer) — `visibility.js`
// - ek hi crop, districts ka fasla 70 km ya kam (haversine)
// - alag alag farmers, kam az kam 2 participants
// - transport: sab se sasti service jo poora wazan utha sake (warna sab se bari)
// - storage: sab se sasta jo crop leta ho aur itni capacity rakhta ho
//
// Farq sirf planKey mein hai: frontend ka key data badalne par badal jata tha,
// yahan `hash(crop + sorted harvest ids)` hai, is liye jab tak wohi harvests
// plan mein hain key wohi rehti hai (responses usi key par save hote hain).

import { createHash } from 'node:crypto';

import { prisma } from '../../db/prisma.js';
import { forbidden, notFound } from '../../lib/errors.js';
import { logActivity, notify } from '../../lib/notify.js';
import { publicHarvestWhere, publicServiceWhere } from '../../lib/visibility.js';
import { serviceDto } from '../services/service.js';

const num = (value) => Number(value ?? 0);

export const NEARBY_KM = 70;
export const DEFAULT_TRIP_KM = 120;

const dateOnly = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : null;

// Do districts ke darmiyan fasla (km). Earth ko gol maan kar.
export function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Plan ki stable key: crop + harvest ids (sort kar ke), sha256 ka chhota hissa.
// Column VarChar(64) hai, is liye 40 characters kaafi hain.
export function planKeyFor(crop, harvestIds) {
  return createHash('sha256')
    .update(`${crop}|${[...harvestIds].sort().join(',')}`)
    .digest('hex')
    .slice(0, 40);
}

async function districtCoordinates() {
  const rows = await prisma.district.findMany({
    select: { name: true, latitude: true, longitude: true },
  });

  const map = new Map();
  for (const row of rows) {
    map.set(row.name, { lat: Number(row.latitude), lon: Number(row.longitude) });
  }
  return map;
}

function participantDto(participant, includePhone) {
  return {
    farmerId: participant.farmerId,
    farmerName: participant.farmerName,
    village: participant.village ?? '',
    district: participant.district,
    quantityKg: participant.quantityKg,
    harvestId: participant.harvestId,
    harvestDate: participant.harvestDate,
    phone: includePhone ? (participant.phone ?? '') : null,
  };
}

const serviceCost = (service, tripDistanceKm) =>
  num(service.baseFee) + num(service.pricePerKm) * tripDistanceKm;

// Cluster se poora plan banata hai (transport, storage, responses).
function buildPlan(cluster, { transports, storages, responses, tripDistanceKm }) {
  const totalKg = cluster.participants.reduce((sum, p) => sum + p.quantityKg, 0);

  // Transport: pehle woh jo poora wazan ek chakkar mein utha sake, sab se sasta.
  const fitting = transports
    .filter((service) => num(service.capacityKg) >= totalKg)
    .sort((a, b) => serviceCost(a, tripDistanceKm) - serviceCost(b, tripDistanceKm));

  const transportService =
    fitting[0] ??
    [...transports].sort((a, b) => num(b.capacityKg) - num(a.capacityKg))[0] ??
    null;

  let transport = null;
  if (transportService) {
    const capacity = Math.max(1, num(transportService.capacityKg));
    const trips = Math.ceil(totalKg / capacity);
    const totalCost = Math.round(serviceCost(transportService, tripDistanceKm) * trips);
    const individualTotal = cluster.participants.reduce(
      (sum, participant) => sum + serviceCost(transportService, tripDistanceKm),
      0,
    );

    transport = {
      service: serviceDto(transportService, { provider: transportService.provider }),
      providerName:
        transportService.provider?.businessName ||
        transportService.provider?.fullName ||
        'Provider',
      trips,
      totalCost,
      individualTotal: Math.round(individualTotal),
      saving: Math.max(0, Math.round(individualTotal) - totalCost),
      perFarmer: cluster.participants.map((participant) => ({
        ...participantDto(participant, true),
        contribution: Math.round((participant.quantityKg / totalKg) * totalCost),
      })),
    };
  }

  // Storage: sab se sasta jo crop leta ho aur poora wazan rakh sake.
  const storageService =
    storages
      .filter(
        (service) =>
          (service.crops ?? []).some((row) => row.crop === cluster.crop) &&
          num(service.availableCapacityKg) >= totalKg,
      )
      .sort((a, b) => num(a.pricePerKgPerMonth) - num(b.pricePerKgPerMonth))[0] ?? null;

  const storage = storageService
    ? {
        service: serviceDto(storageService, { provider: storageService.provider }),
        providerName:
          storageService.provider?.businessName ||
          storageService.provider?.fullName ||
          'Provider',
        monthlyCost: Math.round(totalKg * num(storageService.pricePerKgPerMonth)),
      }
    : null;

  const planKey = planKeyFor(
    cluster.crop,
    cluster.participants.map((p) => p.harvestId),
  );
  const planResponses = responses.get(planKey) ?? {};
  const acceptedCount = cluster.participants.filter(
    (participant) => planResponses[participant.farmerId] === 'accepted',
  ).length;

  return {
    planKey,
    crop: cluster.crop,
    district: cluster.district,
    province: cluster.province,
    totalKg,
    earliestDate: cluster.participants
      .map((participant) => participant.harvestDate)
      .filter(Boolean)
      .sort()[0] ?? null,
    acceptedCount,
    allAccepted: acceptedCount === cluster.participants.length,
    responses: planResponses,
    participants: cluster.participants,
    transport,
    storage,
  };
}

export function planDto(plan, { includePhone = false } = {}) {
  return {
    planKey: plan.planKey,
    crop: plan.crop,
    district: plan.district,
    province: plan.province,
    participants: plan.participants.map((participant) =>
      participantDto(participant, includePhone),
    ),
    totalKg: plan.totalKg,
    earliestDate: plan.earliestDate,
    acceptedCount: plan.acceptedCount,
    allAccepted: plan.allAccepted,
    responses: plan.responses,
    transport: plan.transport,
    storage: plan.storage,
  };
}

// Har request par database se plans — cron ki zaroorat nahi.
export async function computePlans({ tripDistanceKm = DEFAULT_TRIP_KM } = {}) {
  const [harvests, coords, transports, storages, savedResponses] = await Promise.all([
    prisma.harvest.findMany({
      where: publicHarvestWhere(),
      include: { farmer: true },
      orderBy: { createdAt: 'asc' },
    }),
    districtCoordinates(),
    prisma.service.findMany({
      where: { ...publicServiceWhere(), kind: 'transport' },
      include: { provider: true },
    }),
    prisma.service.findMany({
      where: { ...publicServiceWhere(), kind: 'storage' },
      include: { provider: true, crops: true },
    }),
    prisma.sharedPlanResponse.findMany(),
  ]);

  // Responses ko planKey ke hisaab se group kar lo.
  const responses = new Map();
  for (const row of savedResponses) {
    if (!responses.has(row.planKey)) responses.set(row.planKey, {});
    responses.get(row.planKey)[row.farmerId] = row.response;
  }

  const clusters = [];

  for (const harvest of harvests) {
    const harvestCoords = coords.get(harvest.district);
    // Jis district ki location nahi pata, us par fasla nahi nikal sakte.
    if (!harvestCoords) continue;

    const participant = {
      farmerId: harvest.farmerId,
      farmerName: harvest.farmer?.fullName ?? 'Farmer',
      village: harvest.village,
      district: harvest.district,
      quantityKg: num(harvest.quantityKg),
      harvestId: harvest.id,
      harvestDate: dateOnly(harvest.harvestDate),
      phone: harvest.farmer?.phone ?? '',
    };

    let placed = false;
    for (const cluster of clusters) {
      if (cluster.crop !== harvest.crop) continue;
      if (cluster.participants.some((p) => p.farmerId === harvest.farmerId)) continue;

      const near = haversineKm(cluster.coords, harvestCoords) <= NEARBY_KM;
      if (!near) continue;

      cluster.participants.push(participant);
      placed = true;
      break;
    }

    if (!placed) {
      clusters.push({
        crop: harvest.crop,
        district: harvest.district,
        province: harvest.province,
        coords: harvestCoords,
        participants: [participant],
      });
    }
  }

  return clusters
    .filter((cluster) => cluster.participants.length >= 2)
    .map((cluster) =>
      buildPlan(cluster, { transports, storages, responses, tripDistanceKm }),
    );
}

// Farmer ko sirf woh plans jin mein woh khud shamil hai.
export async function listPlans(farmer) {
  const plans = await computePlans();
  const mine = plans.filter((plan) =>
    plan.participants.some((participant) => participant.farmerId === farmer.id),
  );

  return { items: mine.map((plan) => planDto(plan, { includePhone: true })), total: mine.length };
}

export async function respondToPlan(farmer, planKey, response) {
  const plans = await computePlans();
  const plan = plans.find((row) => row.planKey === planKey);

  if (!plan) throw notFound('This plan is no longer available.');

  const participant = plan.participants.find((row) => row.farmerId === farmer.id);
  if (!participant) throw forbidden('You are not part of this group.');

  await prisma.$transaction(async (tx) => {
    await tx.sharedPlanResponse.upsert({
      where: { planKey_farmerId: { planKey, farmerId: farmer.id } },
      create: { planKey, farmerId: farmer.id, response },
      update: { response },
    });

    // Frontend ki wahi khabar: baqi participants ko batate hain ke koi shamil hua.
    if (response === 'accepted') {
      const others = plan.participants
        .filter((row) => row.farmerId !== farmer.id)
        .map((row) => row.farmerId);

      await notify(tx, others, {
        title: 'A neighbour joined your shared plan',
        message: `${participant.farmerName} agreed to share the ${plan.crop} truck from ${plan.district}.`,
        type: 'logistics',
      });

      await logActivity(tx, [farmer.id, ...others], {
        title: 'Shared plan accepted',
        message: `${participant.farmerName} agreed to share the ${plan.crop} transport plan from ${plan.district}.`,
        type: 'logistics',
      });
    }
  });

  // Jawab ke baad plan dobara compute karo taake naya response nazar aaye.
  const updated = (await computePlans()).find((row) => row.planKey === planKey);
  return {
    planKey,
    response,
    plan: updated ? planDto(updated, { includePhone: true }) : null,
  };
}
