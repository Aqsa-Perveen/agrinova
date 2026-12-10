// Responsive image helper: builds AVIF + WebP width variants for the photographs
// bundled in public/images. Every photograph is exported at three or four widths,
// so phones download a small file and large screens still look sharp.

import { esc } from './dom.js';

const WIDTHS = {
  hero: [640, 960, 1280, 1920],
  banner: [480, 800, 1280],
  crop: [320, 480, 800],
};

export function imageWidths(src = '') {
  if (/hero-(fields|dashboard)/.test(src)) return WIDTHS.hero;
  if (/-banner[-.]/.test(src)) return WIDTHS.banner;
  return WIDTHS.crop;
}

const stripVariant = (src) => String(src || '').replace(/\.(webp|avif|jpe?g)$/i, '').replace(/-\d+$/, '');

export function srcset(src, format = 'webp') {
  const base = stripVariant(src);
  return imageWidths(src).map((w) => `${base}-${w}.${format} ${w}w`).join(', ');
}

const defaultWidth = (src) => (imageWidths(src).includes(1280) ? 1280 : 800);

/**
 * picture('/images/crop-wheat.webp', { alt: 'Wheat', className: '...', sizes: '...' })
 * Returns <picture> with AVIF, WebP and a single fallback <img>.
 * `display: contents` keeps existing CSS selectors (e.g. `.market-media img`) working.
 */
export function picture(src, {
  alt = '', className = '', sizes = '100vw', loading = 'lazy',
  fetchpriority = '', width = '', height = '', decoding = 'async', extra = '',
} = {}) {
  if (!src) return '';
  const isUpload = /^data:|^blob:|^\/uploads\//.test(src);
  if (isUpload) {
    return `<img src="${esc(src)}" alt="${esc(alt)}" class="${className}" ${width ? `width="${esc(width)}"` : ''} ${height ? `height="${esc(height)}"` : ''} loading="${loading}" decoding="${decoding}" ${extra} />`;
  }
  const fallback = `${stripVariant(src)}-${defaultWidth(src)}.webp`;
  return `<picture style="display:contents">
    <source type="image/avif" srcset="${srcset(src, 'avif')}" sizes="${sizes}" />
    <source type="image/webp" srcset="${srcset(src, 'webp')}" sizes="${sizes}" />
    <img src="${fallback}" alt="${esc(alt)}" class="${className}" ${width ? `width="${esc(width)}"` : ''} ${height ? `height="${esc(height)}"` : ''} loading="${loading}" decoding="${decoding}" ${fetchpriority ? `fetchpriority="${fetchpriority}"` : ''} ${extra} />
  </picture>`;
}
