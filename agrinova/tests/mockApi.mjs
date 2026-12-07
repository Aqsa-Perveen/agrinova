// A tiny in-memory fake of the AgriNova API for the page smoke test.
//
// It is not a second backend: every handler returns the same envelope the real
// server sends ({ items, total } for lists, plain objects for details), using
// the demo data in src/data/seed.js. That lets the pages render in jsdom without
// a network, Node's fetch, or a database.
import { buildSeed } from '../src/data/seed.js';

const KG = { kg: 1, maund: 40, ton: 1000 };
const kgFor = (quantity, unit) => Number(quantity || 0) * (KG[unit] ?? 1);
const iso = (value) => (value ? String(value).slice(0, 10) : '2026-01-01');

const json = (status, data) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
  text: async () => (data === undefined ? '' : JSON.stringify(data)),
});

export function installMockApi() {
  const db = buildSeed();
  let current = null;

  const harvest = (h) => {
    const farmer = db.users.find((u) => u.id === h.farmerId) ?? {};
    const quantityKg = h.quantityKg ?? kgFor(h.quantity, h.unit);
    return {
      ...h,
      quantityKg,
      pricePerKg: quantityKg ? (Number(h.pricePerUnit) * Number(h.quantity)) / quantityKg : 0,
      harvestDate: iso(h.harvestDate),
      farmerName: farmer.fullName ?? 'Farmer',
      farmerVillage: farmer.village ?? h.village ?? '',
      farmerDistrict: farmer.district ?? h.district,
      farmerProvince: farmer.province ?? h.province,
      farmerExperience: farmer.experienceYears ?? null,
    };
  };

  const handler = (path, method) => {
    const published = db.harvests.filter((h) => h.listingStatus === 'published' && h.availability === 'available').map(harvest);

    if (path === '/auth/login' && method === 'POST') return null; // handled below
    if (path === '/auth/refresh') return json(401, { error: { message: 'No session cookie in the mock.' } });
    if (path === '/auth/me') return current ? json(200, { user: current }) : json(401, { error: { message: 'Not signed in.' } });

    if (path === '/marketplace/listings') return json(200, { items: published, page: 1, pageSize: 50, total: published.length });
    if (path === '/marketplace/stats') {
      return json(200, {
        listings: published.length,
        totalKg: published.reduce((s, h) => s + h.quantityKg, 0),
        farmers: new Set(published.map((h) => h.farmerId)).size,
        districts: new Set(published.map((h) => h.district)).size,
        avgPrice: published.length ? published.reduce((s, h) => s + h.pricePerKg, 0) / published.length : 0,
      });
    }
    if (path.startsWith('/marketplace/listings/')) {
      const row = published.find((h) => h.id === path.split('/').pop());
      if (!row) return json(404, { error: { message: 'Listing not found.' } });
      const farmer = db.users.find((u) => u.id === row.farmerId) ?? {};
      return json(200, {
        ...row,
        farmer: {
          id: farmer.id, fullName: farmer.fullName, phone: farmer.phone,
          village: farmer.village, district: farmer.district, province: farmer.province,
          experienceYears: farmer.experienceYears, memberSince: farmer.createdAt,
        },
        similar: published.filter((h) => h.crop === row.crop && h.id !== row.id).slice(0, 4),
      });
    }

    if (path === '/harvests/mine') {
      const rows = db.harvests.filter((h) => h.farmerId === current?.id).map(harvest);
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }
    if (path === '/harvests/summary') {
      const rows = db.harvests.filter((h) => h.farmerId === current?.id);
      return json(200, {
        total: rows.length,
        published: rows.filter((h) => h.listingStatus === 'published').length,
        drafts: rows.filter((h) => h.listingStatus === 'draft').length,
        sold: rows.filter((h) => h.listingStatus === 'sold').length,
        totalKg: rows.reduce((s, h) => s + (h.quantityKg ?? kgFor(h.quantity, h.unit)), 0),
      });
    }
    if (path.startsWith('/harvests/')) {
      const row = db.harvests.find((h) => h.id === path.split('/').pop());
      return row ? json(200, harvest(row)) : json(404, { error: { message: 'Harvest not found.' } });
    }

    if (path === '/bookings/mine') {
      const isProvider = ['storage_provider', 'transport_provider'].includes(current?.role);
      const rows = db.bookings.filter((b) => (isProvider ? b.providerId === current?.id : b.farmerId === current?.id));
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }
    if (path === '/inquiries/mine') {
      const rows = db.inquiries.filter((q) => q.farmerId === current?.id || q.buyerId === current?.id);
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }

    if (path === '/notifications') {
      const rows = db.notifications.filter((n) => n.userId === current?.id);
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }
    if (path === '/notifications/unread-count') {
      return json(200, { unread: db.notifications.filter((n) => n.userId === current?.id && !n.read).length });
    }
    if (path === '/activities') {
      return json(200, { items: db.activities, page: 1, pageSize: 50, total: db.activities.length });
    }
    if (path === '/recommendations/mine') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/recommendations' && method === 'POST') {
      return json(201, {
        id: 'rec-mock-1',
        recommended: {
          crop: 'Wheat', specificCrop: 'wheat', score: 75, probability: 0.75,
          factors: [
            { label: 'Nitrogen', value: 90, typicalRange: [63.9, 93], inRange: true, detail: 'Your 90 vs typical 63.9–93' },
            { label: 'pH', value: 7, typicalRange: [6, 7.5], inRange: true, detail: 'Your 7 vs typical 6–7.5' },
          ],
        },
        alternatives: [
          { crop: 'Vegetables', specificCrop: 'vegetables', score: 18, probability: 0.18 },
          { crop: 'Maize', specificCrop: 'maize', score: 6, probability: 0.06 },
        ],
        confidence: 'high',
        modelUsed: 'full',
        engine: {
          isTrainedModel: true, label: 'LogisticRegression', version: '1.0.0',
          trainedOn: { kaggle: 1100, synthetic: 400 },
          note: 'The probability is the trained model\'s class probability for this crop.',
        },
        notes: ['Wheat predictions rely on synthetic training data.'],
        inputWarnings: [],
        input: { temperature: 20, humidity: 55, rainfall: 60 },
        createdAt: new Date().toISOString(),
      });
    }
    if (path === '/recommendations/model-info') {
      return json(200, {
        available: true,
        source: 'ml',
        modelVersion: '1.0.0',
        trainedAt: '2026-12-03',
        engine: { isTrainedModel: true, label: 'LogisticRegression', version: '1.0.0' },
        classes: ['banana', 'cotton', 'grapes', 'maize', 'mango', 'muskmelon', 'orange', 'papaya', 'pomegranate', 'potato', 'rice', 'sugarcane', 'vegetables', 'watermelon', 'wheat'],
        cropMap: {},
        syntheticCrops: ['potato', 'sugarcane', 'vegetables', 'wheat'],
        data: { rows: 1500 },
        models: { full: { algorithm: 'logistic_regression', headlineMetrics: { accuracy: 0.97 }, trainedOn: { kaggle: 1100, synthetic: 400 } } },
        notes: ['Predictions come from a model trained on Kaggle crop data plus synthetic rows.'],
      });
    }
    if (path === '/users/me/preferences') {
      return json(200, { preferences: { emailUpdates: true, bookingAlerts: true, marketDigest: false, compact: false } });
    }

    if (path === '/services/mine') {
      const rows = db.services.filter((s) => s.providerId === current?.id);
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }
    if (path === '/services') {
      const rows = db.services.filter((s) => s.listingStatus === 'approved');
      return json(200, { items: rows, page: 1, pageSize: 50, total: rows.length });
    }
    if (path.startsWith('/services/')) {
      const row = db.services.find((s) => s.id === path.split('/').pop());
      return row ? json(200, row) : json(404, { error: { message: 'Service not found.' } });
    }
    if (path === '/provider/stats') {
      return json(200, {
        services: 0, live: 0, pendingListings: 0, capacity: 0,
        pendingBookings: 0, acceptedBookings: 0, completedBookings: 0, earnings: 0,
      });
    }
    if (path === '/shared-logistics/plans') return json(200, { items: [], total: 0 });
    if (path === '/admin/shared-logistics') return json(200, { items: [], total: 0 });

    if (path === '/admin/overview') {
      return json(200, {
        counts: {
          users: db.users.length,
          farmers: db.users.filter((u) => u.role === 'farmer').length,
          buyers: db.users.filter((u) => u.role === 'buyer').length,
          storage: db.users.filter((u) => u.role === 'storage_provider').length,
          transport: db.users.filter((u) => u.role === 'transport_provider').length,
          admins: db.users.filter((u) => u.role === 'admin').length,
          suspended: 0,
          harvests: published.length,
          listings: db.services.filter((s) => s.listingStatus === 'approved').length,
          pendingRegistrations: 0, pendingListings: 0, pendingBookings: 0,
          openReports: 0, inquiries: db.inquiries.length,
        },
        value: { marketplaceKg: 0, bookingValue: 0 },
      });
    }
    if (path === '/admin/users') return json(200, { items: db.users, page: 1, pageSize: 50, total: db.users.length });
    if (path === '/admin/registrations') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/admin/service-listings') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/admin/bookings') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/admin/harvests') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/admin/inquiries') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });
    if (path === '/admin/reports') return json(200, { items: [], page: 1, pageSize: 50, total: 0 });

    return json(404, { error: { message: `Mock has no route for ${method} ${path}` } });
  };

  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(String(url));
    const path = parsed.pathname.replace(/^\/api\/v1/, '');
    const method = (options.method || 'GET').toUpperCase();

    if (path === '/auth/login' && method === 'POST') {
      const body = options.body ? JSON.parse(options.body) : {};
      const user = db.users.find((u) => u.email.toLowerCase() === String(body.email).toLowerCase());
      if (!user) return json(401, { error: { message: 'Email or password is incorrect.' } });
      const { password, ...safe } = user;
      current = safe;
      return json(200, { accessToken: 'mock-token', user: safe });
    }
    if (path === '/auth/register' || path.startsWith('/auth/register/')) {
      return json(500, { error: { message: 'Registration is not part of the render smoke test.' } });
    }
    if (path === '/auth/logout') { current = null; return json(204, undefined); }

    return handler(path, method);
  };

  globalThis.AGRINOVA_API_BASE = 'http://mock.local/api/v1';

  return {
    db,
    signInAs(role) {
      const user = db.users.find((u) => u.role === role);
      const { password, ...safe } = user;
      current = safe;
      return safe;
    },
  };
}
