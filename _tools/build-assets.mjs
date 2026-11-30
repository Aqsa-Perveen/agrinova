import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire('/tmp/tools/index.cjs');
const sharp = require('sharp');
const ffmpegPath = require('ffmpeg-static');

const SRC = '/workspace/chats/d2370986d41200509138aaeb/agrinova/public';
const IMG = path.join(SRC, 'images');
const MEDIA = path.join(SRC, 'media');
const FONTS = path.join(SRC, 'fonts');
await fs.mkdir(MEDIA, { recursive: true });
await fs.mkdir(FONTS, { recursive: true });

const files = (await fs.readdir(IMG)).filter((f) => f.endsWith('.jpg'));
const widthsFor = (name) => {
  if (name === 'hero-fields.jpg') return [640, 960, 1280, 1920];
  if (name.includes('banner')) return [480, 800, 1280];
  return [320, 480, 800];
};

const report = [];
for (const file of files) {
  const base = file.replace(/\.jpg$/, '');
  const input = path.join(IMG, file);
  const meta = await sharp(input).metadata();
  for (const w of widthsFor(file)) {
    const width = Math.min(w, meta.width);
    const key = `${base}-${w}`;
    await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 72, effort: 5 }).toFile(path.join(IMG, `${key}.webp`));
    await sharp(input).resize({ width, withoutEnlargement: true }).avif({ quality: 52, effort: 4 }).toFile(path.join(IMG, `${key}.avif`));
  }
  const defW = widthsFor(file).includes(1280) ? 1280 : Math.min(800, meta.width);
  await sharp(input).resize({ width: defW, withoutEnlargement: true }).webp({ quality: 74 }).toFile(path.join(IMG, `${base}-${defW}.webp`));
  report.push({ file, before: (await fs.stat(input)).size, defW });
}

await sharp(path.join(IMG, 'hero-fields.jpg')).resize({ width: 1280 }).webp({ quality: 70 }).toFile(path.join(MEDIA, 'hero-poster.webp'));
await sharp(path.join(IMG, 'hero-fields.jpg')).resize({ width: 1280 }).jpeg({ quality: 72 }).toFile(path.join(MEDIA, 'hero-poster.jpg'));
await sharp(path.join(IMG, 'hero-fields.jpg')).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80 }).toFile(path.join(SRC, 'og-default.jpg'));

const emblem = path.join(SRC, 'agrinova-emblem.svg');
const iconDefs = [['favicon-32.png', 32], ['favicon-48.png', 48], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]];
for (const [name, size] of iconDefs) {
  if (name.includes('maskable')) {
    const inner = await sharp(emblem, { density: 384 }).resize(Math.round(size * 0.78), Math.round(size * 0.78)).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: '#123D2A' } }).composite([{ input: inner, gravity: 'center' }]).png().toFile(path.join(SRC, name));
  } else {
    await sharp(emblem, { density: 384 }).resize(size, size).png().toFile(path.join(SRC, name));
  }
}

const fps = 24;
const W = 1280, H = 720;
const frames = 4 * fps;
const zoomIn = `zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const zoomOut = `zoompan=z='1.115-0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const filter = [
  `[0:v]scale=1920:-2,${zoomIn},setsar=1[v1]`,
  `[0:v]scale=1920:-2,${zoomOut},setsar=1[v2]`,
  `[v1][v2]concat=n=2:v=1:a=0,format=yuv420p[v]`,
].join(';');
execFileSync(ffmpegPath, [
  '-y', '-loglevel', 'error', '-loop', '1', '-i', path.join(IMG, 'hero-fields.jpg'),
  '-filter_complex', filter, '-map', '[v]',
  '-t', String((frames * 2) / fps), '-r', String(fps), '-an',
  '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'slow', '-crf', '31',
  '-maxrate', '700k', '-bufsize', '1400k', '-movflags', '+faststart',
  path.join(MEDIA, 'hero-fields.mp4'),
], { stdio: 'inherit' });

const fontSrc = '/tmp/tools/node_modules';
const fontMap = [
  ['@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2', 'plus-jakarta-sans-latin.woff2'],
  ['@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2', 'fraunces-latin.woff2'],
];
for (const [from, to] of fontMap) await fs.copyFile(path.join(fontSrc, from), path.join(FONTS, to));

console.log(JSON.stringify({ images: report, videoBytes: (await fs.stat(path.join(MEDIA, 'hero-fields.mp4'))).size }, null, 1));
for (const f of ['plus-jakarta-sans-latin.woff2', 'fraunces-latin.woff2']) {
  console.log(f, (await fs.stat(path.join(FONTS, f))).size);
}
