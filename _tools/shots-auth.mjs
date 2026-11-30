import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');

const base = 'http://127.0.0.1:3000';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const shot = async (hash, file, wait = 4200) => {
  await page.goto(`${base}/#/${hash}`, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, wait));
  const state = await page.evaluate(() => {
    const p = document.querySelector('[data-video-panel]');
    if (!p) return { panel: false };
    const v = p.querySelector('video');
    return {
      panel: true,
      classes: p.className,
      src: v?.getAttribute('src') || '',
      paused: v?.paused,
      readyState: v?.readyState,
      poster: v?.getAttribute('poster'),
      toggleHidden: p.querySelector('[data-video-toggle]')?.hidden,
      toggleText: p.querySelector('[data-video-label]')?.textContent,
    };
  });
  await page.screenshot({ path: file });
  return state;
};

console.log('register', JSON.stringify(await shot('register/farmer', 'shots/auth-register.png')));
console.log('login', JSON.stringify(await shot('login', 'shots/auth-login.png')));

// Sign in as the demo administrator, then screenshot user management.
await page.goto(`${base}/#/login`, { waitUntil: 'networkidle2' });
await page.waitForSelector('[data-demo="admin"]');
await page.click('[data-demo="admin"]');
await new Promise((r) => setTimeout(r, 1500));
await page.goto(`${base}/#/admin/users`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2500));
console.log('users', JSON.stringify(await page.evaluate(() => ({
  stats: [...document.querySelectorAll('.hero-stat')].map((n) => n.textContent.trim()),
  hash: location.hash,
}))));
await page.screenshot({ path: 'shots/admin-users.png', fullPage: false });

console.log('errors', JSON.stringify(errors));
await browser.close();
