// Image save karne ki jagah. Abhi local `uploads/images` folder; baad mein
// Cloudflare R2 ya S3 par shift karna ho to sirf yeh file badalni hogi.

import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import sharp from 'sharp';

import { env } from '../config/env.js';
import { badRequest } from './errors.js';

export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const IMAGE_DIR = resolve(env.UPLOAD_DIR, 'images');

// Buffer (memory mein aayi hui file) ko WebP bana kar disk par likhta hai.
// sharp khud hi EXIF (camera, GPS, phone) hata deta hai, aur `rotate()` photo ko
// uske orientation ke hisaab se seedha kar deta hai.
export async function saveImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw badRequest('Choose an image file to upload.');
  }

  await mkdir(IMAGE_DIR, { recursive: true });

  const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}.webp`;

  try {
    const info = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(join(IMAGE_DIR, fileName));

    return {
      url: `/uploads/images/${fileName}`,
      width: info.width,
      height: info.height,
      bytes: info.size,
    };
  } catch {
    throw badRequest('That file is not a readable image. Upload a JPEG, PNG or WebP photo.');
  }
}
