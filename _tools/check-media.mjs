// Verifies the new per-page photography and the two extra background clips
// against the built site. Run: node _tools/check-media.mjs
import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');

const BASE = 'http://127.0.0.1:4173/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

const failed = [];
page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

async function login(role) {
  await page.evaluate(() => sessionStorage.removeItem('agrinova.session')).catch(() => {});
  await page.goto(BASE + '#/login', { waitUntil: 'networkidle2' });
  await page.waitForSelector(`[data-demo="${role}"]`);
  await page.evaluate((r) => document.querySelector(`[data-demo="${r}"]`).click(), role);
  await page.waitForFunction(() => !location.hash.includes('/login'), { timeout: 8000 });
  await sleep(400);
}

const photos = {};
async function visit(path, key) {
  await page.evaluate((p) => { location.hash = p; }, path);
  await page.waitForSelector('main h1', { timeout: 8000 });
  await sleep(500);
  const src = await page.evaluate(() => document.querySelector('.hero-photo')?.currentSrc ?? null);
  photos[key ?? path] = src ? src.replace(BASE, '/').replace(/^\/?/, '/') : null;
}

// Guest pages
await page.goto(BASE + '#/marketplace', { waitUntil: 'networkidle2' });
await visit('/marketplace');
await visit('/');
await visit('/login', 'login');

const roles = {
  farmer: ['/farmer/dashboard', '/farmer/harvests', '/farmer/crop-recommendation', '/farmer/inquiries', '/farmer/storage', '/farmer/transport', '/farmer/bookings', '/farmer/shared-logistics', '/farmer/calculator'],
  buyer: ['/buyer/dashboard', '/buyer/inquiries'],
  storage_provider: ['/storage/dashboard', '/storage/services', '/storage/bookings'],
  transport_provider: ['/transport/dashboard', '/transport/services', '/transport/bookings'],
  admin: ['/admin/dashboard', '/admin/users', '/admin/registrations', '/admin/listings', '/admin/harvests', '/admin/bookings', '/admin/logistics', '/admin/reports', '/admin/activity'],
};
for (const [role, paths] of Object.entries(roles)) {
  await login(role);
  for (const p of paths) await visit(p);
}

// Background clips: marketplace (market-loop) and farmer dashboard (harvest-loop)
async function videoCheck(path, label) {
  await page.evaluate((p) => { location.hash = p; }, path);
  await page.waitForSelector('.page-video', { timeout: 8000 });
  await sleep(5200);
  const state = await page.evaluate(() => {
    const v = document.querySelector('.page-video');
    const t = document.querySelector('.page-hero [data-video-toggle]');
    return {
      src: v?.currentSrc?.split('/').pop() ?? '',
      time: Number(v?.currentTime?.toFixed(2) ?? 0),
      paused: v?.paused,
      toggleHidden: t?.hidden ?? true,
      label: t?.querySelector('[data-video-label]')?.textContent ?? '',
      opacity: v ? getComputedStyle(v).opacity : '',
      pressed: t?.getAttribute('aria-pressed'),
    };
  });
  let afterPause = null;
  if (!state.toggleHidden) {
    await page.evaluate(() => document.querySelector('.page-hero [data-video-toggle]').click());
    await sleep(400);
    afterPause = await page.evaluate(() => {
      const v = document.querySelector('.page-video');
      const t = document.querySelector('.page-hero [data-video-toggle]');
      return { paused: v.paused, label: t.querySelector('[data-video-label]').textContent, pressed: t.getAttribute('aria-pressed') };
    });
  }
  return { label, path, ...state, afterPause };
}

await login('farmer');
const farmerVideo = await videoCheck('/farmer/dashboard', 'harvest-loop');
const marketVideo = await videoCheck('/marketplace', 'market-loop');

// Narrow viewport must keep the still image and hide the clip.
await page.setViewport({ width: 390, height: 844 });
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.page-hero', { timeout: 8000 });
await sleep(2200);
const mobile = await page.evaluate(() => ({
  videoSrc: document.querySelector('.page-video')?.getAttribute('src') ?? '',
  toggleHidden: document.querySelector('.page-hero [data-video-toggle]')?.hidden ?? true,
}));

const unique = new Set(Object.values(photos).filter(Boolean));
console.log(JSON.stringify({
  pagesWithPhoto: Object.keys(photos).length,
  uniqueImages: unique.size,
  duplicates: Object.entries(photos).filter(([, v], i, arr) => v && arr.filter(([, x]) => x === v).length > 1),
  photos,
  farmerVideo,
  marketVideo,
  mobile,
  failed: [...new Set(failed)],
  errors,
}, null, 1));

await browser.close();
