import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire('/tmp/tools/index.cjs');
const sharp = require('sharp');
const ffmpegPath = require('ffmpeg-static');

const IMG = '/workspace/chats/d2370986d41200509138aaeb/agrinova/public/images';
const MEDIA = '/workspace/chats/d2370986d41200509138aaeb/agrinova/public/media';
const src = path.join(IMG, 'hero-fields.jpg');

for (const w of [640, 960, 1280, 1920]) {
  await sharp(src).resize({ width: w }).avif({ quality: 45, effort: 5 }).toFile(path.join(IMG, `hero-fields-${w}.avif`));
  await sharp(src).resize({ width: w }).webp({ quality: 70, effort: 5 }).toFile(path.join(IMG, `hero-fields-${w}.webp`));
}
await sharp(src).resize({ width: 960 }).webp({ quality: 58 }).toFile(path.join(MEDIA, 'hero-poster.webp'));
await sharp(src).resize({ width: 960 }).jpeg({ quality: 62 }).toFile(path.join(MEDIA, 'hero-poster.jpg'));

const fps = 24, W = 960, H = 540, frames = 4 * fps;
const zoomIn = `zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const zoomOut = `zoompan=z='1.115-0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${fps}`;
const filter = [
  `[0:v]scale=1600:-2,${zoomIn},setsar=1[v1]`,
  `[0:v]scale=1600:-2,${zoomOut},setsar=1[v2]`,
  `[v1][v2]concat=n=2:v=1:a=0,format=yuv420p[v]`,
].join(';');
execFileSync(ffmpegPath, [
  '-y', '-loglevel', 'error', '-loop', '1', '-i', src,
  '-filter_complex', filter, '-map', '[v]',
  '-t', String((frames * 2) / fps), '-r', String(fps), '-an',
  '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'slow', '-crf', '33',
  '-maxrate', '480k', '-bufsize', '960k', '-movflags', '+faststart',
  path.join(MEDIA, 'hero-fields.mp4'),
], { stdio: 'inherit' });

for (const f of ['hero-fields-960.avif', 'hero-fields-1280.webp', 'hero-poster.webp']) {
  console.log(f, (await fs.stat(path.join(IMG, f))).size);
}
console.log('video', (await fs.stat(path.join(MEDIA, 'hero-fields.mp4'))).size);
