// Integration test: the real frontend services against a running backend.
//
// Start the API first (backend: npm run dev, seeded database), then:
//   node tests/api.integration.mjs
// It reads http://127.0.0.1:4000 by default; set AGRINOVA_API_URL to change it.
// Read-only apart from one harvest that is created and deleted again.

globalThis.AGRINOVA_API_BASE = `${process.env.AGRINOVA_API_URL ?? 'http://127.0.0.1:4000'}/api/v1`;

const auth = await import('../src/services/authService.js');
const harvests = await import('../src/services/harvestService.js');
const market = await import('../src/services/marketplaceService.js');
const bookings = await import('../src/services/bookingService.js');
const logistics = await import('../src/services/logisticsService.js');
const notifications = await import('../src/services/notificationService.js');
const reco = await import('../src/services/recommendationService.js');
const admin = await import('../src/services/adminService.js');
const providers = await import('../src/services/providerService.js');

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
};

// The backend needs a moment to accept connections.
const health = await fetch(`${globalThis.AGRINOVA_API_BASE}/health`).then((r) => r.json()).catch(() => null);
if (health?.status !== 'ok') {
  console.error('Backend is not running. Start it first: cd backend && npm run dev');
  process.exit(2);
}

const demoPassword = process.env.DEMO_PASSWORD;
if (!demoPassword) {
  console.error('DEMO_PASSWORD is required to run this test.');
  process.exit(2);
}

console.log('# farmer');
const farmer = await auth.login('farmer@agrinova.demo', demoPassword);
check('demo farmer signs in', farmer.ok, farmer.error);
check('current user is a farmer', (await auth.getCurrentUser())?.role === 'farmer');

const myHarvests = await harvests.listHarvestsForFarmer();
check('harvest list is an array', Array.isArray(myHarvests));
check('harvest rows carry quantityKg', myHarvests.every((h) => Number.isFinite(h.quantityKg)));
const summary = await harvests.summaryForFarmer();
check('summary has the five counters', ['total', 'published', 'drafts', 'sold', 'totalKg'].every((k) => k in summary));

const stats = await market.marketplaceStats();
check('marketplace stats', Number(stats.listings) >= 0 && Number(stats.totalKg) >= 0);
const listings = await market.searchListings({ sort: 'newest' });
check('marketplace list is an array', Array.isArray(listings));
const detail = listings[0] ? await market.getListing(listings[0].id) : null;
check('listing detail has a farmer block', detail && detail.farmer && 'fullName' in detail.farmer);
check('listing detail has similar rows', detail && Array.isArray(detail.similar));

const services = await bookings.listPublicServices('storage');
check('storage services list', Array.isArray(services));
check('public services are approved', services.every((s) => s.listingStatus === 'approved'));
const myBookings = await bookings.listForFarmer();
check('farmer bookings list', Array.isArray(myBookings));
const plans = await logistics.listForFarmer();
check('shared plans list', Array.isArray(plans));

const inbox = await notifications.listNotifications(undefined, { limit: 5 });
check('notifications list', Array.isArray(inbox));
check('unread count is a number', Number.isFinite(await notifications.countUnread()));

const advice = await reco.getRecommendation(undefined, {
  ph: 7, nitrogen: 90, phosphorus: 45, potassium: 45,
  temperature: 20, humidity: 55, rainfall: 450,
  soilType: 'Loam', water: 'Medium', season: 'Rabi (Oct-Mar)',
});
check('crop advisor returns a crop', Boolean(advice.recommended?.crop));
check('advisor reports its engine', Boolean(advice.engine?.label));
const history = await reco.historyForFarmer();
check('recommendation history is an array', Array.isArray(history));

// One real write, cleaned up immediately.
const created = await harvests.createHarvest(undefined, {
  crop: 'Wheat', quantity: 12, unit: 'maund', pricePerUnit: 3900,
  harvestDate: '2030-01-01', province: 'Punjab', district: 'Sahiwal',
  village: 'Integration test', grade: 'A', description: 'Created by tests/api.integration.mjs', photos: [],
});
check('harvest create returns a record', Boolean(created.id));
const afterCreate = await harvests.listHarvestsForFarmer();
check('new harvest is in the list', afterCreate.some((h) => h.id === created.id));
await harvests.deleteHarvest(created.id);
const afterDelete = await harvests.listHarvestsForFarmer();
check('harvest delete removes it', !afterDelete.some((h) => h.id === created.id));

await auth.logout();

console.log('# admin');
const adminLogin = await auth.login('admin@agrinova.demo', demoPassword);
check('demo admin signs in', adminLogin.ok, adminLogin.error);
const overview = await admin.getOverview();
check('overview counts users', Number(overview.counts.users) > 0);
check('admin harvest list', (await admin.allHarvests()).length > 0);
check('admin booking list', Array.isArray(await admin.allBookings()));
check('admin registrations list', Array.isArray(await admin.registrationsForReview()));
check('admin pending listings list', Array.isArray(await admin.pendingListings()));
check('admin reports list', Array.isArray(await admin.listReports()));
check('admin shared logistics list', Array.isArray(await logistics.listPlansForAdmin()));
await auth.logout();

console.log('# storage provider');
const providerLogin = await auth.login('storage@agrinova.demo', demoPassword);
check('demo provider signs in', providerLogin.ok, providerLogin.error);
check('provider services list', Array.isArray(await providers.listServices({ providerId: true })));
const providerStats = await providers.providerStats();
check('provider stats has counts', ['services', 'live', 'pendingBookings', 'earnings'].every((k) => k in providerStats));
check('provider bookings list', Array.isArray(await bookings.listForProvider()));
await auth.logout();

console.log('# buyer');
const buyerLogin = await auth.login('buyer@agrinova.demo', demoPassword);
check('demo buyer signs in', buyerLogin.ok, buyerLogin.error);
check('buyer inquiries list', Array.isArray(await market.listInquiriesForBuyer()));
await auth.logout();

console.log(`\n${passed} checks passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
