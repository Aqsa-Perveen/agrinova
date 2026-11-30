import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const require = createRequire('/tmp/tools/index.cjs');
const sharp = require('sharp');

const IMG = '/workspace/chats/d2370986d41200509138aaeb/agrinova/public/images';
const files = (await fs.readdir(IMG)).filter((f) => f.endsWith('.jpg') && !f.startsWith('hero-fields'));
const widthsFor = (name) => (name.includes('banner') ? [480, 800, 1280] : [320, 480, 800]);

for (const file of files) {
  const base = file.replace(/\.jpg$/, '');
  const input = path.join(IMG, file);
  const meta = await sharp(input).metadata();
  for (const w of widthsFor(file)) {
    const width = Math.min(w, meta.width);
    await sharp(input).resize({ width, withoutEnlargement: true }).avif({ quality: 42, effort: 5 }).toFile(path.join(IMG, `${base}-${w}.avif`));
    await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 68, effort: 5 }).toFile(path.join(IMG, `${base}-${w}.webp`));
  }
  const defW = widthsFor(file).includes(1280) ? 1280 : Math.min(800, meta.width);
  await sharp(input).resize({ width: defW, withoutEnlargement: true }).webp({ quality: 70 }).toFile(path.join(IMG, `${base}-${defW}.webp`));
}
let total = 0;
for (const f of await fs.readdir(IMG)) total += (await fs.stat(path.join(IMG, f))).size;
console.log('image dir bytes', total);
