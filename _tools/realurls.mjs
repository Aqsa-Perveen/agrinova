// Browser check for real URLs, the new legal pages and the WhatsApp share link.
import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const out = {};

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

// 1. deep link straight into a sub-path (server must serve the app shell)
await page.setViewport({ width: 1440, height: 900 });
const deep = await page.goto(`${BASE}/marketplace`, { waitUntil: 'networkidle2' });
out.deepStatus = deep.status();
out.deepTitle = await page.title();
out.deepHeading = await page.$eval('h1', (el) => el.textContent.trim()).catch(() => null);
out.deepCards = (await page.$$('.card, article')).length;

// 2. client-side navigation keeps the URL real and does not reload
await page.evaluate(() => { window.__marker = 'same-page'; });
await page.click('a[href="/about"]');
await new Promise((r) => setTimeout(r, 600));
out.afterAbout = {
  url: page.url().replace(BASE, ''),
  stillSameDocument: await page.evaluate(() => window.__marker === 'same-page'),
  title: await page.title(),
  h1: await page.$eval('h1', (el) => el.textContent.trim()),
};

// 3. privacy + terms
for (const path of ['/privacy', '/terms']) {
  const resp = await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle2' });
  out[path] = {
    status: resp.status(),
    title: await page.title(),
    canonical: await page.$eval('link[rel="canonical"]', (el) => el.href),
    sections: (await page.$$('.card')).length,
  };
}

// 4. listing detail: WhatsApp share link
await page.goto(`${BASE}/marketplace`, { waitUntil: 'networkidle2' });
const listingHref = await page.$eval('a[href^="/marketplace/"]', (el) => el.getAttribute('href'));
await page.goto(`${BASE}${listingHref}`, { waitUntil: 'networkidle2' });
const share = await page.$eval('a[href^="https://wa.me/"]', (el) => ({
  href: el.getAttribute('href'),
  target: el.getAttribute('target'),
  rel: el.getAttribute('rel'),
  label: el.textContent.trim(),
}));
out.listing = listingHref;
out.share = {
  ...share,
  text: decodeURIComponent(share.href.split('text=')[1] ?? ''),
};

// 5. legacy #/ link still resolves to a real path
await page.goto(`${BASE}/#/marketplace`, { waitUntil: 'networkidle2' });
out.legacyHash = page.url().replace(BASE, '');

// 6. signed-in redirect lands on a real path
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2' });
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button, a')].find((el) => /farmer/i.test(el.textContent));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 1200));
out.afterLogin = page.url().replace(BASE, '');

// 7. mobile width: no sideways scroll on a long-form page
await page.setViewport({ width: 390, height: 844 });
await page.goto(`${BASE}/privacy`, { waitUntil: 'networkidle2' });
out.mobile = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
}));

out.consoleErrors = errors;
console.log(JSON.stringify(out, null, 2));
await browser.close();
