// Services-layer tests (no browser needed).
// Run with:  npm run test:logic
const makeStore = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
};
globalThis.localStorage = makeStore();
globalThis.sessionStorage = makeStore();
globalThis.window = { dispatchEvent() {}, addEventListener() {} };

const { initDatabase, resetDemoData, db } = await import('../src/services/db.js');
const auth = await import('../src/services/authService.js');
const providers = await import('../src/services/providerService.js');
const harvests = await import('../src/services/harvestService.js');
const market = await import('../src/services/marketplaceService.js');
const bookings = await import('../src/services/bookingService.js');
const logistics = await import('../src/services/logisticsService.js');
const calc = await import('../src/services/calculatorService.js');
const reco = await import('../src/services/recommendationService.js');
const notifications = await import('../src/services/notificationService.js');
const admin = await import('../src/services/adminService.js');
const users = await import('../src/services/userService.js');
const { todayIso } = await import('../src/utils/format.js');

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed++;
  else { failed++; console.log(`  FAIL: ${name} ${detail}`); }
};
const throws = async (fn) => {
  try { await fn(); return null; } catch (e) { return e.message; }
};
const section = (t) => console.log(`\n# ${t}`);

initDatabase();

section('Seed data and login');
check('30 demo users', db.users.all().length === 30, String(db.users.all().length));
check('wrong password rejected', !(await auth.login('farmer@agrinova.demo', 'nope')).ok);
for (const account of auth.DEMO_ACCOUNTS) {
  const res = await auth.loginAsDemo(account.role);
  check(`demo login ${account.role}`, res.ok && res.user.role === account.role);
  check(`password hidden for ${account.role}`, res.user.password === undefined);
}
check('session gives current user', (await auth.getCurrentUser())?.role === 'admin');
auth.logout();
check('logout clears session', (await auth.getCurrentUser()) === null);

section('Registration');
const dup = await auth.register('farmer', { email: 'FARMER@agrinova.demo', password: 'abcdef', fullName: 'X' });
check('duplicate email blocked', !dup.ok);
const reg = await auth.register('farmer', {
  email: 'new.farmer@test.pk', password: 'abcdef', fullName: 'New Farmer', phone: '0300-1234567',
  province: 'Punjab', district: 'Okara', village: 'Test', farmSize: '5', landUnit: 'acre',
  soilType: 'Loam', irrigation: 'Canal', experienceYears: '3', role: 'admin',
});
check('farmer registered', reg.ok && reg.user.role === 'farmer');
check('role cannot be injected', reg.user.role === 'farmer');
check('farm size converted to number', reg.user.farmSize === 5);
check('cannot register as admin', !(await auth.register('admin', { email: 'a@b.pk', password: 'x' })).ok);

section('Two-level provider approval');
const sReg = await auth.register('storage_provider', {
  email: 'new.store@test.pk', password: 'abcdef', fullName: 'New Store', phone: '0303-1234567',
  businessName: 'New Store Ltd', province: 'Punjab', district: 'Sahiwal', address: 'Main road',
});
check('provider starts pending', sReg.ok && sReg.user.registrationStatus === 'pending');
const storageInput = { title: 'Test Godown', storageType: 'Godown', province: 'Punjab', district: 'Sahiwal', capacityKg: '50000', availableCapacityKg: '40000', pricePerKgPerMonth: '3', supportedCrops: ['Wheat'], facilities: ['Backup power'], description: 'demo' };
check('pending provider cannot add service', Boolean(await throws(() => providers.createService(sReg.user.id, storageInput))));
await providers.reviewProviderRegistration(sReg.user.id, 'approved', '', 'usr_a01');
const svc = await providers.createService(sReg.user.id, storageInput);
check('new service starts pending', svc.listingStatus === 'pending');
check('pending service is private', !(await bookings.listPublicServices('storage')).some((s) => s.id === svc.id));
await providers.reviewService(svc.id, 'approved', '', 'usr_a01');
check('approved service is public', (await bookings.listPublicServices('storage')).some((s) => s.id === svc.id));
await providers.reviewProviderRegistration(sReg.user.id, 'rejected', 'test', 'usr_a01');
check('rejected provider hides service', !(await bookings.listPublicServices('storage')).some((s) => s.id === svc.id));
check('both approval levels stored separately', db.users.find(sReg.user.id).registrationStatus === 'rejected' && db.services.find(svc.id).listingStatus === 'approved');
check('seed pending listing hidden (sv_st04)', !(await bookings.listPublicServices('storage')).some((s) => s.id === 'sv_st04'));
check('seed pending transport hidden (sv_tr08)', !(await bookings.listPublicServices('transport')).some((s) => s.id === 'sv_tr08'));
const edited = await providers.updateService('sv_st02', 'usr_s01', { ...db.services.find('sv_st02'), supportedCrops: ['Wheat', 'Rice'] });
check('editing approved listing returns it to pending', edited.listingStatus === 'pending');
await providers.reviewService('sv_st02', 'approved', '', 'usr_a01');
check('provider cannot edit another provider service', Boolean(await throws(() => providers.updateService('sv_st03', 'usr_s01', db.services.find('sv_st03')))));

section('Harvests and marketplace');
const before = (await market.searchListings()).length;
const h = await harvests.createHarvest('usr_f01', { crop: 'Rice', quantity: '50', unit: 'maund', pricePerUnit: '7000', harvestDate: '2030-01-01', province: 'Punjab', district: 'Sahiwal', village: 'Harappa', grade: 'A', publish: false });
check('new harvest is draft', h.listingStatus === 'draft');
check('draft not in marketplace', (await market.searchListings()).length === before);
await harvests.publishHarvest(h.id, 'usr_f01');
check('published harvest appears', (await market.searchListings()).length === before + 1);
check('kg price conversion (7000/40 = 175)', Math.abs((await market.searchListings({ crop: 'Rice', query: 'Harappa' }))[0].pricePerKg - 175) < 0.001);
const updated = await harvests.updateHarvest(h.id, 'usr_f01', { ...h, quantity: '60' });
check('harvest edited', updated.quantity === 60);
check('other farmer cannot edit', Boolean(await throws(() => harvests.updateHarvest(h.id, 'usr_f02', h))));
check('negative quantity rejected', Boolean(await throws(() => harvests.createHarvest('usr_f01', { ...h, quantity: '-1' }))));
check('filter by crop', (await market.searchListings({ crop: 'Wheat' })).every((l) => l.crop === 'Wheat'));
check('filter by province', (await market.searchListings({ province: 'Sindh' })).every((l) => l.province === 'Sindh'));
check('filter max price', (await market.searchListings({ maxPricePerKg: 60 })).every((l) => l.pricePerKg <= 60));
check('draft hv_15 hidden', !(await market.searchListings()).some((l) => l.id === 'hv_15'));
check('sold hv_16 hidden', !(await market.searchListings()).some((l) => l.id === 'hv_16'));
await harvests.deleteHarvest(h.id, 'usr_f01');
check('harvest deleted', db.harvests.find(h.id) === null);

section('Buyer inquiries');
const inq = await market.createInquiry('usr_b01', { harvestId: 'hv_14', quantity: '50', offeredPrice: '8500', message: 'hello' });
check('inquiry pending', inq.status === 'pending');
check('farmer notified', db.notifications.where((n) => n.userId === 'usr_f14' && n.title === 'Buyer inquiry received').length === 1);
check('duplicate pending inquiry blocked', Boolean(await throws(() => market.createInquiry('usr_b01', { harvestId: 'hv_14', quantity: '10', offeredPrice: '8000' }))));
check('quantity above stock blocked', Boolean(await throws(() => market.createInquiry('usr_b02', { harvestId: 'hv_14', quantity: '9999', offeredPrice: '8000' }))));
check('farmer cannot inquire', Boolean(await throws(() => market.createInquiry('usr_f02', { harvestId: 'hv_14', quantity: '1', offeredPrice: '1' }))));
const listingBefore = await market.getListing('hv_14', { id: 'usr_b01', role: 'buyer' });
check('phone hidden before acceptance', listingBefore.farmer.phone === null);
const accepted = await market.respondToInquiry(inq.id, 'usr_f14', { status: 'accepted', reply: 'ok' });
check('inquiry accepted with buyer phone', accepted.status === 'accepted' && accepted.buyerPhone !== '');
check('accepting reserves harvest', db.harvests.find('hv_14').availability === 'reserved');
check('phone visible after acceptance', Boolean((await market.getListing('hv_14', { id: 'usr_b01', role: 'buyer' })).farmer.phone));
check('other farmer cannot answer', Boolean(await throws(() => market.respondToInquiry(inq.id, 'usr_f02', { status: 'declined' }))));
check('guest sees masked farmer name', (await market.getListing('hv_01', null)).farmer.fullName.includes('sign in'));
const inq2 = await market.createInquiry('usr_b02', { harvestId: 'hv_10', quantity: '1000', offeredPrice: '60' });
check('buyer can withdraw', (await market.withdrawInquiry(inq2.id, 'usr_b02')).status === 'withdrawn');

section('Storage and transport bookings');
const stBefore = db.services.find('sv_st02').availableCapacityKg;
const stBooking = await bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st02', crop: 'Wheat', quantityKg: '5000', date: '2030-01-01', durationMonths: '2' });
check('storage booking pending', stBooking.status === 'pending');
check('storage estimate = qty x price x months', stBooking.estimatedCost === 5000 * 2.5 * 2, String(stBooking.estimatedCost));
check('over-capacity storage rejected', Boolean(await throws(() => bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st02', crop: 'Wheat', quantityKg: '999999', date: '2030-01-01', durationMonths: '1' }))));
check('unsupported crop rejected', Boolean(await throws(() => bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st02', crop: 'Mango', quantityKg: '100', date: '2030-01-01', durationMonths: '1' }))));
const todayBooking = await bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st02', crop: 'Wheat', quantityKg: '10', date: todayIso(), durationMonths: '1' });
check('booking dated today accepted', todayBooking.status === 'pending');
await bookings.cancelBooking(todayBooking.id, 'usr_f01');
check('past date rejected', Boolean(await throws(() => bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st02', crop: 'Wheat', quantityKg: '100', date: '2001-01-01', durationMonths: '1' }))));
check('cannot book pending listing', Boolean(await throws(() => bookings.createBooking('usr_f01', { kind: 'storage', serviceId: 'sv_st04', crop: 'Wheat', quantityKg: '100', date: '2030-01-01', durationMonths: '1' }))));
check('wrong provider cannot respond', Boolean(await throws(() => bookings.respondToBooking(stBooking.id, 'usr_s02', 'accepted'))));
await bookings.respondToBooking(stBooking.id, 'usr_s01', 'accepted', 'welcome');
check('accepting reserves capacity', db.services.find('sv_st02').availableCapacityKg === stBefore - 5000);
await bookings.cancelBooking(stBooking.id, 'usr_f01');
check('cancelling restores capacity', db.services.find('sv_st02').availableCapacityKg === stBefore);
check('cannot cancel twice', Boolean(await throws(() => bookings.cancelBooking(stBooking.id, 'usr_f01'))));
const tr = await bookings.createBooking('usr_f02', { kind: 'transport', serviceId: 'sv_tr01', crop: 'Wheat', quantityKg: '3000', date: '2030-01-01', pickupLocation: 'A', destination: 'B', distanceKm: '100' });
check('transport estimate = base + km x rate', tr.estimatedCost === 3000 + 85 * 100, String(tr.estimatedCost));
check('over-capacity transport rejected', Boolean(await throws(() => bookings.createBooking('usr_f02', { kind: 'transport', serviceId: 'sv_tr01', crop: 'Wheat', quantityKg: '9000', date: '2030-01-01', pickupLocation: 'A', destination: 'B', distanceKm: '100' }))));
await bookings.respondToBooking(tr.id, 'usr_t01', 'rejected', 'busy');
check('rejection note stored', db.bookings.find(tr.id).providerNote === 'busy');
const tr2 = await bookings.createBooking('usr_f02', { kind: 'transport', serviceId: 'sv_tr01', crop: 'Wheat', quantityKg: '1000', date: '2030-01-01', pickupLocation: 'A', destination: 'B', distanceKm: '10' });
await bookings.respondToBooking(tr2.id, 'usr_t01', 'accepted');
check('booking completed', (await bookings.completeBooking(tr2.id, 'usr_t01')).status === 'completed');
check('farmer notified of completion', (await notifications.listNotifications('usr_f02')).some((n) => n.title === 'Booking completed'));

section('Shared logistics');
const plans = logistics.computePlans();
const wheat = plans.find((p) => p.crop === 'Wheat');
check('wheat plan groups 3 farmers', wheat?.participants.length === 3);
check('wheat total 17,000 kg (3 Sahiwal farmers)', wheat?.totalKg === 17000, String(wheat?.totalKg));
check('far-off farmer excluded from the group', !plans.some((p) => p.participants.some((x) => x.farmerId === 'usr_f14')));
check('wheat transport = 20-ton truck', wheat?.transport?.service.id === 'sv_tr02');
check('wheat shared cost = 6000 + 160x120', wheat?.transport?.totalCost === 25200);
check('contributions add up', Math.abs(wheat.transport.perFarmer.reduce((s, p) => s + p.contribution, 0) - wheat.transport.totalCost) <= 3);
check('saving is positive', wheat.transport.saving > 0);
check('storage suggestion fits', wheat.storage?.service.availableCapacityKg >= 9000);
check('farmer f01 sees the plan', logistics.listForFarmer('usr_f01').length >= 1);
check('cannot book share before accepting', Boolean(await throws(() => logistics.bookMyShare('usr_f01', wheat.planKey))));
await logistics.respondToPlan('usr_f01', wheat.planKey, 'accepted');
const share = await logistics.bookMyShare('usr_f01', wheat.planKey);
check('share booking created', share.sharedPlanKey === wheat.planKey && share.status === 'pending');
check('only own share booked', share.quantityKg === 12000, String(share.quantityKg));
check('no duplicate share booking', Boolean(await throws(() => logistics.bookMyShare('usr_f01', wheat.planKey))));

section('Sell or store calculator');
const base = { quantity: 100, currentPrice: 4000, futurePrice: 4600, storageCostPerUnitPerMonth: 20, transportCost: 5000, storageMonths: 3, lossPercent: 2 };
const r = calc.calculateSellOrStore(base);
check('sell now net', r.sellNow.net === 395000);
check('store net', r.store.net === 98 * 4600 - 6000 - 5000);
check('difference', r.difference === r.store.net - r.sellNow.net);
check('better = store', r.better === 'store');
check('sell wins with lower future price', calc.calculateSellOrStore({ ...base, futurePrice: 3900 }).better === 'sell');
check('validation catches bad input', Object.keys(calc.validateCalculatorInput({ ...base, quantity: '', lossPercent: 150 })).length === 2);

section('Crop recommendation (demo engine)');
const wheatInput = { province: 'Punjab', district: 'Sahiwal', soilType: 'Loam', ph: '7', nitrogen: '100', phosphorus: '45', potassium: '45', temperature: '18', humidity: '55', rainfall: '450', water: 'Medium', season: 'Rabi (Oct-Mar)' };
const rec = await reco.getRecommendation('usr_f01', wheatInput);
check('typical Rabi inputs recommend wheat', rec.recommended.crop === 'Wheat', rec.recommended.crop);
check('three alternatives', rec.alternatives.length === 3);
check('engine labelled as not trained', rec.engine.isTrainedModel === false);
check('factors explained', rec.recommended.factors.length >= 9);
const riceInput = { ...wheatInput, soilType: 'Clay', ph: '6.5', temperature: '30', rainfall: '1500', water: 'High', season: 'Kharif (Apr-Sep)' };
check('wet Kharif inputs recommend rice or sugarcane', ['Rice', 'Sugarcane'].includes((await reco.getRecommendation('usr_f01', riceInput)).recommended.crop));
check('missing pH rejected', Boolean(await throws(() => reco.getRecommendation('usr_f01', { ...wheatInput, ph: '' }))));
check('history saved', reco.historyForFarmer('usr_f01').length >= 2);

section('Profile, admin and reports');
const p = await users.updateProfile('usr_f01', { village: 'Harappa', farmSize: '14', role: 'admin', email: 'farmer@agrinova.demo' });
check('profile update ignores role', p.farmSize === 14 && p.role === 'farmer');
check('email clash blocked', Boolean(await throws(() => users.updateProfile('usr_f01', { email: 'buyer@agrinova.demo' }))));
await users.setUserActive('usr_f02', false, 'usr_a01');
check('suspended user cannot log in', !(await auth.login('ghulam.rasool@agrinova.demo', 'demo123')).ok);
check('suspended farmer listings hidden', !(await market.searchListings()).some((l) => l.farmerId === 'usr_f02'));
await users.setUserActive('usr_f02', true, 'usr_a01');
const rep = await admin.createReport('usr_b01', { targetType: 'harvest', targetId: 'hv_01', reason: 'This listing looks unrealistic.' });
check('report created', rep.status === 'open');
check('short report rejected', Boolean(await throws(() => admin.createReport('usr_b01', { targetType: 'harvest', targetId: 'hv_01', reason: 'bad' }))));
await admin.reviewReport(rep.id, 'resolved', 'checked', 'usr_a01');
check('report resolved', db.reports.find(rep.id).status === 'resolved');
const ov = await admin.getOverview();
check('overview counts', ov.counts.farmers >= 14 && ov.counts.buyers === 4 && ov.counts.pendingRegistrations >= 1);
check('unread count then mark all read', (await notifications.countUnread('usr_f01')) > 0 && (notifications.markAllRead('usr_f01'), notifications.countUnread('usr_f01') === 0));
check('activity feed limited', (await notifications.listActivities({ limit: 3 })).length === 3);

section('Persistence and reset');
check('data persisted', JSON.parse(localStorage.getItem('agrinova.v2.data')).users.length >= 30);
resetDemoData();
check('reset restores seed', db.users.all().length === 30);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
