// Renders the AgriNova hero stage to a 12-second, seamlessly looping 1080p clip.
// Usage (from repo root):
//   node _tools/hero-video/render.mjs --still   # one frame, for layout checks
//   node _tools/hero-video/render.mjs           # full 360-frame render + encode
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');
const sharp = require('sharp');
const FFMPEG = '/tmp/ffm/node_modules/ffmpeg-static/ffmpeg';

const CHAT = '/workspace/chats/d2370986d41200509138aaeb';
const ROOT = path.join(CHAT, '_tools/hero-video');
const STAGE = path.join(ROOT, 'stage.html');
const FRAMES = '/tmp/hero-frames';
const PUBLIC = path.join(CHAT, 'agrinova/public');
const IMG = path.join(PUBLIC, 'images');
const MEDIA = path.join(PUBLIC, 'media');

const FPS = 30;
const SECONDS = 12;
const TOTAL = FPS * SECONDS;
const stillOnly = process.argv.includes('--still');

await fs.mkdir(FRAMES, { recursive: true });
await fs.mkdir(MEDIA, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto('file://' + STAGE, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
// Freeze every CSS animation so each frame is a deterministic timestamp.
await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
const seek = (ms) => page.evaluate((t) => document.getAnimations().forEach((a) => { a.currentTime = t; }), ms);

if (stillOnly) {
  await seek(0);
  await page.screenshot({ path: path.join(CHAT, 'shots/hero-still-0.png') });
  await seek(6000);
  await page.screenshot({ path: path.join(CHAT, 'shots/hero-still-6.png') });
  await browser.close();
  console.log('stills written');
  process.exit(0);
}

// --- frames -------------------------------------------------------------
const t0 = Date.now();
for (let i = 0; i < TOTAL; i++) {
  await seek((i * 1000) / FPS);
  await page.screenshot({
    path: path.join(FRAMES, `f${String(i).padStart(3, '0')}.jpg`),
    type: 'jpeg',
    quality: 94,
  });
  if (i % 60 === 0) process.stdout.write(`frame ${i}/${TOTAL} ${Math.round((Date.now() - t0) / 1000)}s\n`);
}
await browser.close();

// --- encode -------------------------------------------------------------
const encode = (out, w, h, crf, maxrate) => {
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-framerate', String(FPS), '-i', path.join(FRAMES, 'f%03d.jpg'),
    '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow',
    '-crf', String(crf), '-maxrate', maxrate, '-bufsize', `${parseInt(maxrate, 10) * 2}k`,
    '-g', String(FPS * 2), '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', '-an',
    '-frames:v', String(TOTAL),
    out,
  ], { stdio: 'inherit' });
};

const master = path.join(MEDIA, 'hero-dashboard.mp4');
encode(master, 1920, 1080, 24, '2600k');
// Desktop hero: 900p keeps the dashboard type crisp on a 1440px hero without
// shipping the full 1080p master to every visitor.
const site = path.join(MEDIA, 'hero-dashboard-1600.mp4');
encode(site, 1600, 900, 26, '1500k');

// --- poster frame: the exact opening frame, so the still and the clip match
const posterSrc = path.join(FRAMES, 'f000.jpg');
await sharp(posterSrc).jpeg({ quality: 84 }).toFile(path.join(IMG, 'hero-dashboard.jpg'));
for (const w of [640, 960, 1280, 1920]) {
  await sharp(posterSrc).resize({ width: w }).webp({ quality: 74, effort: 5 }).toFile(path.join(IMG, `hero-dashboard-${w}.webp`));
  await sharp(posterSrc).resize({ width: w }).avif({ quality: 52, effort: 4 }).toFile(path.join(IMG, `hero-dashboard-${w}.avif`));
}
await sharp(posterSrc).resize({ width: 1280 }).jpeg({ quality: 82 }).toFile(path.join(MEDIA, 'hero-dashboard-poster.jpg'));

const stat = async (p) => (await fs.stat(p)).size;
console.log(JSON.stringify({
  frames: TOTAL,
  master: { bytes: await stat(master) },
  site: { bytes: await stat(site) },
  poster1920: { bytes: await stat(path.join(IMG, 'hero-dashboard-1920.webp')) },
}, null, 1));
