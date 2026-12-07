// Pure-function tests (no browser, no network, no database).
// Run with:  npm run test:logic
//
// The service-layer tests moved to tests/pages.smoke.mjs (renders against a mock
// API) and to the backend's own Vitest suite. What is left here is the maths and
// formatting that runs in the browser and must stay correct.

const calc = await import('../src/services/calculatorService.js');
const reco = await import('../src/services/recommendationService.js');
const { kgFor, formatKg, formatPKR, todayIso, timeAgo, initials } = await import('../src/utils/format.js');
const { isSafePhoto, photosFrom, photoOf, galleryOf } = await import('../src/utils/photos.js');
const { v, validate } = await import('../src/utils/validators.js');
const { distanceKm, districtsFor } = await import('../src/data/locations.js');
const { CROP_NAMES, cropCategory, cropImage, DEMO_PASSWORD } = await import('../src/config/constants.js');

let passed = 0;
let failed = 0;
const check = (name, condition, detail = '') => {
  if (condition) passed++;
  else { failed++; console.log(`  FAIL: ${name} ${detail}`); }
};
const section = (t) => console.log(`\n# ${t}`);

section('Sell-or-store calculator');
const base = calc.defaultCalculatorInput;
const result = calc.calculateSellOrStore(base);
check('sell-now revenue', result.sellNow.revenue === 100 * 4000);
check('storage quantity after loss', Math.abs(result.store.quantityAfterLoss - 98) < 1e-9);
check('storage cost', result.store.storageCost === 100 * 20 * 3);
check('difference is store minus sell', result.difference === result.store.net - result.sellNow.net);
check('break-even price is positive', result.breakEvenFuturePrice > 0);
check('better is sell or store', ['sell', 'store'].includes(result.better));
const betterStore = calc.calculateSellOrStore({ ...base, futurePrice: 9000 });
check('higher future price prefers storing', betterStore.better === 'store');
const betterSell = calc.calculateSellOrStore({ ...base, futurePrice: 100 });
check('lower future price prefers selling', betterSell.better === 'sell');

const calcErrors = calc.validateCalculatorInput({ ...base, quantity: '', lossPercent: 120 });
check('missing quantity flagged', Boolean(calcErrors.quantity));
check('loss above 100 flagged', Boolean(calcErrors.lossPercent));

section('Units and formatting');
check('kg stays kg', kgFor(10, 'kg') === 10);
check('maund is 40 kg', kgFor(2, 'maund') === 80);
check('ton is 1000 kg', kgFor(1, 'ton') === 1000);
check('formatKg shows tonnes', formatKg(2500).includes('2.5'));
check('formatPKR has PKR', formatPKR(1234).includes('PKR'));
check('todayIso is YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(todayIso()));
check('timeAgo returns a string', typeof timeAgo(new Date().toISOString()) === 'string');
check('initials of two names', initials('Ali Raza') === 'AR');

section('Photo helpers');
check('upload URL is safe', isSafePhoto('/uploads/images/abc.webp'));
check('https URL is safe', isSafePhoto('https://example.com/a.jpg'));
check('javascript URL is rejected', !isSafePhoto('javascript:alert(1)'));
check('data URL is safe', isSafePhoto('data:image/jpeg;base64,AAAA'));
check('photosFrom drops bad entries', photosFrom(['/uploads/a.webp', 'javascript:x']).length === 1);
check('photoOf returns cover', photoOf({ photos: ['/uploads/a.webp'] }) === '/uploads/a.webp');
check('photoOf falls back', photoOf({}, '/images/x.webp') === '/images/x.webp');
check('galleryOf fallback list', galleryOf({}, '/images/x.webp').length === 1);

section('Field validators');
check('required rejects empty', v.required()('') !== '');
check('required accepts text', v.required()('Ali') === '');
check('required accepts non-empty array', v.required()(['Wheat']) === '');
check('positive rejects zero', v.positive()(0) !== '');
check('positive accepts 5', v.positive()(5) === '');
check('phone accepts 0300-1234567', v.phone()('0300-1234567') === '');
check('phone rejects 12345', v.phone()('12345') !== '');
check('email accepts a@b.pk', v.email()('a@b.pk') === '');
check('schema collects first error', validate({ crop: '', quantity: 0 }, { crop: [v.required()], quantity: [v.positive()] }).quantity !== undefined);

section('Districts and crops');
check('Punjab has districts', districtsFor('Punjab').length > 0);
check('same district is 0 km', distanceKm('Lahore', 'Lahore') === 0);
check('Lahore to Karachi is far', distanceKm('Lahore', 'Karachi') > 500);
check('crop list includes Wheat', CROP_NAMES.includes('Wheat'));
check('Wheat is a grain', cropCategory('Wheat') === 'Grains');
check('unknown crop has fallback image', cropImage('Dragonfruit').includes('/images/'));
check('demo password is the seeded one', DEMO_PASSWORD === 'DemoTest@2026');

section('Crop advisor input validation');
const good = { ph: 7, nitrogen: 90, phosphorus: 45, potassium: 45, temperature: 20, humidity: 55, rainfall: 450, soilType: 'Loam', water: 'Medium', season: 'Rabi (Oct-Mar)' };
check('complete input is valid', Object.keys(reco.validateRecommendationInput(good)).length === 0);
check('missing pH is invalid', Boolean(reco.validateRecommendationInput({ ...good, ph: '' }).ph));
check('missing soil type is invalid', Boolean(reco.validateRecommendationInput({ ...good, soilType: '' }).soilType));

console.log(`\n${passed} checks passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
