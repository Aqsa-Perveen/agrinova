// Builds responsive variants for the new page photographs and two extra
// background clips. Run from the repo root: node _tools/add-page-media.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire('/tmp/tools/index.cjs');
const sharp = require('sharp');
const ffmpegPath = require('ffmpeg-static');

const ROOT = '/workspace/chats/d2370986d41200509138aaeb/agrinova/public';
const IMG = path.join(ROOT, 'images');
const MEDIA = path.join(ROOT, 'media');
await fs.mkdir(MEDIA, { recursive: true });

const files = (await fs.readdir(IMG)).filter((f) => f.startsWith('page-') && f.endsWith('.jpg'));
const WIDTHS = [480, 800, 1280];
const report = [];

for (const file of files) {
  const base = file.replace(/\.jpg$/, '');
  const input = path.join(IMG, file);
  const meta = await sharp(input).metadata();
  for (const w of WIDTHS) {
    const width = Math.min(w, meta.width);
    await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 72, effort: 5 }).toFile(path.join(IMG, `${base}-${w}.webp`));
    await sharp(input).resize({ width, withoutEnlargement: true }).avif({ quality: 52, effort: 4 }).toFile(path.join(IMG, `${base}-${w}.avif`));
  }
  report.push({ file, width: meta.width, height: meta.height });
}

// Two more clips, same recipe as the homepage hero: a slow zoom in and out of a
// still frame, silent, small enough to load after the page is already usable.
const fps = 24;
const W = 960, H = 540;
const frames = 4 * fps;
const zoomIn = `zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const zoomOut = `zoompan=z='1.115-0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const filter = [
  `[0:v]scale=1920:-2,${zoomIn},setsar=1[v1]`,
  `[0:v]scale=1920:-2,${zoomOut},setsar=1[v2]`,
  `[v1][v2]concat=n=2:v=1:a=0,format=yuv420p[v]`,
].join(';');

const clips = [
  ['page-market-hall-banner.jpg', 'market-loop.mp4'],
  ['page-farm-dawn-banner.jpg', 'harvest-loop.mp4'],
];
const videoSizes = {};
for (const [still, out] of clips) {
  execFileSync(ffmpegPath, [
    '-y', '-loglevel', 'error', '-loop', '1', '-i', path.join(IMG, still),
    '-filter_complex', filter, '-map', '[v]',
    '-t', String((frames * 2) / fps), '-r', String(fps), '-an',
    '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'slow', '-crf', '31',
    '-maxrate', '700k', '-bufsize', '1400k', '-movflags', '+faststart',
    path.join(MEDIA, out),
  ], { stdio: 'inherit' });
  videoSizes[out] = (await fs.stat(path.join(MEDIA, out))).size;
}

console.log(JSON.stringify({ images: report.length, report, videoSizes }, null, 1));
