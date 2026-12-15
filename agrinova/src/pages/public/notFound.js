// Friendly 404 page. The router renders this for any unknown hash route too.
import { CROPS } from '../../config/constants.js';
import { icon } from '../../utils/icons.js';
import { esc } from '../../utils/dom.js';
import { picture } from '../../utils/media.js';
import { t } from '../../services/language.js';

export function render({ path = '' } = {}) {
  const asked = String(path || '').replace(/^\//, '');
  const lead = asked
    ? esc(t('We could not find “{name}”.', { name: asked }))
    : t('The page you were looking for could not be found.');
  return `
  <section class="max-w-[900px] mx-auto px-6 py-16 sm:py-24">
    <div class="grid gap-8 md:grid-cols-[1.05fr_.95fr] items-center">
      <div>
        <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('mapPin')} ${t('Error 404')}</span>
        <h1 class="text-[clamp(30px,5vw,46px)] leading-tight mt-4 text-forest">${t('This field is not on the map.')}</h1>
        <p class="text-[15px] text-stone-600 mt-3 leading-relaxed max-w-md">
          ${lead}
          ${t('It may have been moved or sold. Try the marketplace, or head back to the homepage.')}
        </p>
        <div class="flex flex-wrap gap-3 mt-7">
          <a class="btn btn-primary" href="/">${icon('home')} ${t('Back to homepage')}</a>
          <a class="btn btn-outline" href="/marketplace">${icon('basket')} ${t('Browse marketplace')}</a>
        </div>
        <div class="mt-8">
          <div class="text-[11px] font-bold uppercase tracking-[.16em] text-stone-500 mb-2">${t('Popular crops')}</div>
          <div class="flex flex-wrap gap-2">
            ${CROPS.slice(0, 6).map((c) => `<a class="badge badge-stone" href="/marketplace?crop=${encodeURIComponent(c.name)}">${esc(t(c.name))}</a>`).join('')}
          </div>
        </div>
      </div>
      <div class="photo-tile min-h-[260px]">
        ${picture('/images/farmer-banner-1280.webp', { alt: t('Farmer walking through a wheat field at sunset'), sizes: '(min-width: 768px) 420px, 100vw', loading: 'eager' })}
        <span class="cap"><strong>${t('Still looking for a buyer?')}</strong><span>${t('Fresh harvests are listed every day.')}</span></span>
      </div>
    </div>
  </section>`;
}

export function meta() {
  return { title: t('Page not found'), noindex: true, path: '/404' };
}
