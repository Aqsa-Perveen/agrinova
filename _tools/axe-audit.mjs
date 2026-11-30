import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');
const axeSource = fs.readFileSync('/tmp/tools/node_modules/axe-core/axe.min.js', 'utf8');

const BASE = 'http://127.0.0.1:4173/';
const PAGES = {
  farmer: ['/farmer/dashboard', '/farmer/harvests', '/farmer/profile', '/farmer/storage', '/farmer/transport', '/farmer/bookings', '/farmer/calculator', '/farmer/crop-recommendation', '/farmer/inquiries', '/farmer/shared-logistics'],
  storage_provider: ['/storage/dashboard', '/storage/services', '/storage/bookings', '/storage/profile'],
  transport_provider: ['/transport/dashboard', '/transport/services', '/transport/bookings', '/transport/profile'],
  buyer: ['/buyer/dashboard', '/buyer/inquiries', '/buyer/profile'],
  admin: ['/admin/dashboard', '/admin/users', '/admin/registrations', '/admin/listings', '/admin/harvests', '/admin/bookings', '/admin/logistics', '/admin/reports', '/admin/activity'],
};
const SHARED = ['/settings', '/notifications', '/marketplace', '/'];

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(role) {
  await page.evaluate(() => sessionStorage.removeItem('agrinova.session')).catch(() => {});
  await page.goto(BASE + '#/login', { waitUntil: 'networkidle2' });
  await page.waitForSelector(`[data-demo="${role}"]`);
  await page.evaluate((r) => document.querySelector(`[data-demo="${r}"]`).click(), role);
  await page.waitForFunction((r) => location.hash.includes(`/${r.split('_')[0]}/`) || location.hash.includes('/dashboard'), { timeout: 8000 }, role);
  await sleep(300);
}

async function audit(path) {
  await page.evaluate((p) => { location.hash = p; }, path);
  await page.waitForSelector('main h1', { timeout: 8000 });
  await sleep(1100);
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    return r.violations.map((v) => ({
      id: v.id, impact: v.impact, help: v.help,
      nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(' '), summary: n.failureSummary?.split('\n')[1]?.trim() })),
      count: v.nodes.length,
    }));
  });
  return result;
}

const all = {};
for (const [role, paths] of Object.entries(PAGES)) {
  await login(role);
  for (const path of paths) {
    const v = await audit(path);
    if (v.length) all[`${role} ${path}`] = v;
  }
}
await login('farmer');
for (const path of SHARED) {
  const v = await audit(path);
  if (v.length) all[`shared ${path}`] = v;
}

await browser.close();
const keys = Object.keys(all);
console.log(`pages with violations: ${keys.length}`);
for (const key of keys) {
  console.log(`\n## ${key}`);
  for (const v of all[key]) console.log(`- [${v.impact}] ${v.id}: ${v.help} (${v.count})`, JSON.stringify(v.nodes));
}
if (consoleErrors.length) console.log('\nconsole errors:', [...new Set(consoleErrors)].slice(0, 8));
