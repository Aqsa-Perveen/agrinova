// Focused check for the homepage hero clip: it must actually play on a wide
// screen, expose the pause control, keep the poster underneath, and fall back to
// the still photograph on phones / reduced motion.
import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');

const URL = process.env.URL || 'http://127.0.0.1:3000/';
const out = (o) => console.log(JSON.stringify(o, null, 1));

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.setViewport({ width: 1440, height: 820 });
await page.goto(URL, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 3200));

const desktop = await page.evaluate(() => {
  const v = document.querySelector('[data-hero-video]');
  const hero = document.querySelector('[data-hero]');
  const toggle = document.querySelector('[data-video-toggle]');
  return {
    src: v?.getAttribute('src') || '',
    poster: v?.getAttribute('poster') || '',
    readyState: v?.readyState,
    paused: v?.paused,
    duration: Number(v?.duration || 0),
    currentTime: Number(v?.currentTime || 0),
    videoWidth: v?.videoWidth,
    videoHeight: v?.videoHeight,
    videoOn: hero?.classList.contains('hero-video-on'),
    toggleVisible: toggle ? !toggle.hidden : false,
    toggleLabel: toggle?.querySelector('[data-video-label]')?.textContent,
    // The button must not sit under the stat strip that overlaps the hero edge.
    toggleOnTop: (() => {
      const r = toggle.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit && (hit === toggle || toggle.contains(hit)));
    })(),
  };
});
await page.screenshot({ path: '/workspace/chats/d2370986d41200509138aaeb/shots/hero-home-check.png' });

// Pause control must work.
const toggle = await page.$('[data-video-toggle]');
if (toggle) await toggle.click();
await new Promise((r) => setTimeout(r, 400));
const afterPause = await page.evaluate(() => {
  const v = document.querySelector('[data-hero-video]');
  const t = document.querySelector('[data-video-toggle]');
  return { paused: v.paused, pressed: t.getAttribute('aria-pressed'), label: t.querySelector('[data-video-label]').textContent };
});

// Phone: no clip, still photograph only.
const phone = await browser.newPage();
await phone.setViewport({ width: 390, height: 780, isMobile: true });
await phone.goto(URL, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1500));
const mobile = await phone.evaluate(() => {
  const hero = document.querySelector('[data-hero]');
  const v = document.querySelector('[data-hero-video]');
  const t = document.querySelector('[data-video-toggle]');
  const img = document.querySelector('.hero-media img.bg');
  return {
    src: v?.getAttribute('src') || '',
    staticHero: hero?.classList.contains('hero-static'),
    toggleHidden: t ? t.hidden : true,
    posterImage: img?.currentSrc || '',
  };
});

await browser.close();
out({ desktop, afterPause, mobile, errors: errors.slice(0, 6) });
if (!desktop.videoOn || desktop.videoWidth < 1280 || mobile.src) process.exitCode = 1;
if (!desktop.toggleOnTop || !afterPause.paused) process.exitCode = 1;
