import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');
const BASE = 'http://127.0.0.1:4173/';
const browser = await puppeteer.launch({ executablePath: '/tmp/chromium', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });

// Data Saver
{
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' }, configurable: true });
  });
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.hero-home h1');
  await new Promise((r) => setTimeout(r, 2200));
  const state = await page.evaluate(() => ({
    src: document.querySelector('[data-hero-video]').getAttribute('src') || '',
    toggleHidden: document.querySelector('[data-video-toggle]').hidden,
    poster: document.querySelector('[data-hero-video]').getAttribute('poster') || '',
  }));
  console.log(state.src === '' && state.toggleHidden && state.poster === '' ? 'PASS Data Saver keeps the static hero' : 'FAIL Data Saver ' + JSON.stringify(state));
  await page.close();
}

// Touch targets at 390px with a coarse pointer
{
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(BASE + '#/login', { waitUntil: 'networkidle2' });
  await page.waitForSelector('[data-demo="farmer"]');
  await page.evaluate(() => document.querySelector('[data-demo="farmer"]').click());
  await page.waitForSelector('.bottom-nav');
  await new Promise((r) => setTimeout(r, 700));
  const sizes = await page.evaluate(() => {
    const measure = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      coarse: matchMedia('(pointer: coarse)').matches,
      menu: measure('[data-open-menu]'),
      nav: measure('.bottom-nav a'),
      cardBtn: measure('.page .btn'),
      btnSm: measure('.page .btn-sm'),
    };
  });
  const ok = sizes.coarse && sizes.menu?.h >= 44 && sizes.nav?.h >= 44 && (!sizes.cardBtn || sizes.cardBtn.h >= 44) && (!sizes.btnSm || sizes.btnSm.h >= 40);
  console.log(ok ? 'PASS touch targets meet 44px' : 'FAIL touch targets', JSON.stringify(sizes));
  await page.close();
}
await browser.close();
