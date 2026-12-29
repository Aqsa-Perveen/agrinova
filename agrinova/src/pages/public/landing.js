// Public homepage: photographic hero, the journey, role cards and proof strip.
import { PHOTOS, DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../config/constants.js';
import { icon } from '../../utils/icons.js';
import { marketplaceStats } from '../../services/marketplaceService.js';
import { photoTile } from '../../components/ui.js';
import { esc } from '../../utils/dom.js';
import { picture } from '../../utils/media.js';
import { t } from '../../services/language.js';

export async function render() {
  const stats = await marketplaceStats();
  const liveListings = stats.listings;
  const features = t('how.features');
  const steps = t('journey.steps');
  const phrases = t('hero.phrases');
  const trust = t('hero.trust');
  const roleCard = (key) => t(`roles.cards.${key}`);

  return `
  <section class="hero-home" data-hero>
    <div class="hero-media" aria-hidden="true">
      ${picture(PHOTOS.home, { alt: '', className: 'bg', sizes: '100vw', loading: 'eager', fetchpriority: 'high' })}
      <video class="hero-video" data-hero-video muted loop playsinline preload="none"
        tabindex="-1" aria-hidden="true"></video>
    </div>
    <div class="hero-scrim" aria-hidden="true"></div>
    <div class="inner">
      <div class="max-w-2xl">
        <span class="eyebrow hero-rise">${icon('leaf')} ${esc(t('hero.eyebrow'))}</span>
        <h1 class="display hero-heading hero-rise" style="animation-delay:.1s">
          <span class="hero-heading-fixed">${esc(t('hero.headline'))}</span>
          <span class="hero-rotator" data-hero-rotator>
            ${phrases.map((phrase, i) => `
              <span class="hero-rotator-item${i === 0 ? ' is-active' : ''}" data-hero-phrase>${esc(phrase)}</span>`).join('')}
          </span>
        </h1>
        <p class="lead hero-rise" style="animation-delay:.22s">
          ${esc(t('hero.lead'))}
        </p>
        <div class="hero-cta hero-rise" style="animation-delay:.32s">
          <a class="btn btn-gold btn-lg" href="/register">${icon('sprout')} ${esc(t('hero.ctaPrimary'))}</a>
          <a class="btn btn-light btn-lg" href="/marketplace">${icon('basket')} ${esc(t('hero.ctaSecondary'))}</a>
        </div>
        <ul class="trust-row" aria-label="${esc(t('hero.trustLabel'))}">
          <li>${icon('shield', 'w-4 h-4')} ${esc(trust[0])}</li>
          <li>${icon('scale', 'w-4 h-4')} ${esc(trust[1])}</li>
          <li>${icon('lock', 'w-4 h-4')} ${esc(trust[2])}</li>
        </ul>
      </div>
    </div>
    <button class="hero-video-toggle" type="button" data-video-toggle hidden aria-pressed="false">
      <span data-video-icon>${icon('pause', 'w-4 h-4')}</span>
      <span data-video-label>${esc(t('hero.videoPause'))}</span>
    </button>
  </section>

  <div class="max-w-[1240px] mx-auto px-6 mt-10 relative z-10">
    <div class="stat-strip reveal shadow-[0_30px_60px_-40px_rgba(18,61,42,.6)]">
      <div><div class="v" data-count="${liveListings}">${liveListings}</div><div class="k">${esc(t('stats.listings'))}</div></div>
      <div><div class="v" data-count="${Math.round(stats.totalKg / 1000)}">${Math.round(stats.totalKg / 1000)}</div><div class="k">${esc(t('stats.tonnes'))}</div></div>
      <div><div class="v" data-count="${stats.farmers}">${stats.farmers}</div><div class="k">${esc(t('stats.farmers'))}</div></div>
      <div><div class="v">PKR ${Math.round(stats.avgPrice)}</div><div class="k">${esc(t('stats.avgPrice'))}</div></div>
    </div>
  </div>

  <section id="how" class="max-w-[1240px] mx-auto px-6 py-20 scroll-mt-20">
    <div class="max-w-xl mb-10 reveal">
      <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('activity')} ${esc(t('how.eyebrow'))}</span>
      <h2 class="text-[clamp(26px,3.4vw,40px)] leading-tight mt-4 text-forest">${esc(t('how.title'))}</h2>
      <p class="text-stone-600 mt-3 text-[15px] leading-relaxed">
        ${esc(t('how.text'))}
      </p>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${features.map((f, i) => `
        <article class="card card-hover feature-card reveal" style="transition-delay:${i * 40}ms">
          <div class="feature-ico">${icon(f.icon)}</div>
          <h3 class="text-[16px] font-extrabold text-forest font-body">${esc(f.title)}</h3>
          <p class="text-[13px] text-stone-600 leading-relaxed mt-1.5">${esc(f.text)}</p>
        </article>`).join('')}
    </div>
  </section>

  <section class="bg-white border-y border-[#EDEFE6]">
    <div class="max-w-[1240px] mx-auto px-6 py-20">
      <div class="grid gap-10 lg:grid-cols-[1.1fr_1fr] items-center">
        <div class="grid grid-cols-2 gap-4">
          ${photoTile({ src: PHOTOS.page.silos, title: t('tiles.storage.title'), text: t('tiles.storage.text'), href: '/login' })}
          ${photoTile({ src: PHOTOS.page.fieldTruck, title: t('tiles.transport.title'), text: t('tiles.transport.text'), href: '/login' })}
          ${photoTile({ src: PHOTOS.wheat, title: t('tiles.wheat.title'), text: t('tiles.wheat.text'), href: '/marketplace' })}
          ${photoTile({ src: PHOTOS.fruits, title: t('tiles.produce.title'), text: t('tiles.produce.text'), href: '/marketplace' })}
        </div>
        <div class="reveal">
          <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('layers')} ${esc(t('journey.eyebrow'))}</span>
          <h2 class="text-[clamp(24px,3vw,36px)] leading-tight mt-4 text-forest">${esc(t('journey.title'))}</h2>
          <div class="mt-7 space-y-5">
            ${steps.map((s) => `
              <div class="flex gap-4">
                <span class="shrink-0 w-10 h-10 rounded-xl bg-forest text-[#A8F06A] grid place-items-center text-[12px] font-extrabold">${s.n}</span>
                <div>
                  <div class="text-[14px] font-extrabold text-forest">${esc(s.title)}</div>
                  <div class="text-[13px] text-stone-600 leading-relaxed mt-0.5">${esc(s.text)}</div>
                </div>
              </div>`).join('')}
          </div>
          <a class="btn btn-primary mt-7" href="/register">${icon('arrowRight')} ${esc(t('journey.start'))}</a>
        </div>
      </div>
    </div>
  </section>

  <section id="roles" class="max-w-[1240px] mx-auto px-6 py-20 scroll-mt-20">
    <div class="flex flex-wrap items-end justify-between gap-4 mb-8 reveal">
      <div>
        <span class="eyebrow" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('users')} ${esc(t('roles.eyebrow'))}</span>
        <h2 class="text-[clamp(26px,3.2vw,38px)] leading-tight mt-4 text-forest">${esc(t('roles.title'))}</h2>
      </div>
      <a class="btn btn-outline" href="/marketplace">${icon('basket')} ${esc(t('roles.seeMarketplace'))}</a>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <a class="role-card reveal" href="/register/farmer">
        ${picture(PHOTOS.farmer, { alt: roleCard('farmer').title, sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' })}
        <span class="rb"><h3>${esc(roleCard('farmer').title)}</h3><p>${esc(roleCard('farmer').text)}</p></span>
      </a>
      <a class="role-card reveal" href="/register/buyer">
        ${picture(PHOTOS.market, { alt: roleCard('buyer').title, sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' })}
        <span class="rb"><h3>${esc(roleCard('buyer').title)}</h3><p>${esc(roleCard('buyer').text)}</p></span>
      </a>
      <a class="role-card reveal" href="/register/storage_provider">
        ${picture(PHOTOS.storage, { alt: roleCard('storage').title, sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' })}
        <span class="rb"><h3>${esc(roleCard('storage').title)}</h3><p>${esc(roleCard('storage').text)}</p></span>
      </a>
      <a class="role-card reveal" href="/register/transport_provider">
        ${picture(PHOTOS.transport, { alt: roleCard('transport').title, sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' })}
        <span class="rb"><h3>${esc(roleCard('transport').title)}</h3><p>${esc(roleCard('transport').text)}</p></span>
      </a>
      <a class="role-card reveal" href="/login" style="background:linear-gradient(135deg,#123D2A,#1B7038)">
        ${picture(PHOTOS.admin, { alt: roleCard('admin').title, sizes: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw' })}
        <span class="rb"><h3>${esc(roleCard('admin').title)}</h3><p>${esc(roleCard('admin').text)}</p></span>
      </a>
      <div class="card card-pad reveal flex flex-col justify-between" style="background:linear-gradient(135deg,#F4FAF1,#EAF4E4)">
        <div>
          <div class="feature-ico">${icon('sparkles')}</div>
          <h3 class="text-[16px] font-extrabold text-forest">${esc(t('roles.demoTitle'))}</h3>
          <p class="text-[13px] text-stone-600 mt-1.5 leading-relaxed">${esc(t('roles.demoText', { password: DEMO_PASSWORD }))}</p>
        </div>
        <div class="flex flex-wrap gap-1.5 mt-4">
          ${DEMO_ACCOUNTS.map((a) => `<a class="btn btn-sm btn-outline" href="/login" data-demo="${a.role}">${esc(t(`roles.cards.${a.role.replace('_provider', '')}`).title)}</a>`).join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="max-w-[1240px] mx-auto px-6 pb-20">
    <div class="relative overflow-hidden rounded-[26px] reveal" style="background:#0F3524">
      ${picture(PHOTOS.page.handoff, { alt: '', className: 'absolute inset-0 w-full h-full object-cover opacity-40', sizes: '100vw' })}
      <div class="relative px-8 py-14 sm:px-12 max-w-xl">
        <span class="eyebrow">${icon('leaf')} ${esc(t('closing.eyebrow'))}</span>
        <h2 class="text-white text-[clamp(26px,3.4vw,38px)] leading-tight mt-4">${esc(t('closing.title'))}</h2>
        <p class="text-[#CFE3D5] text-[14px] leading-relaxed mt-3">
          ${esc(t('closing.text'))}
        </p>
        <div class="flex flex-wrap gap-2.5 mt-6">
          <a class="btn btn-gold" href="/register/farmer">${icon('sprout')} ${esc(t('closing.joinFarmer'))}</a>
          <a class="btn btn-light" href="/login">${icon('arrowRight')} ${esc(t('closing.exploreDemo'))}</a>
        </div>
      </div>
    </div>
  </section>`;
}

// ---------------------------------------------------------------- hero video
// The clip is optional polish: it never loads for people who ask for reduced
// motion or turn on Data Saver, and the poster image stays as a static fallback.
let detachVideo = () => {};
let stopRotator = () => {};

export function mount({ root }) {
  detachVideo();
  stopRotator();
  detachVideo = () => {};
  stopRotator = () => {};

  // The headline rotator runs on every screen, so it is set up before the
  // optional clip decides whether to load.
  stopRotator = startHeroRotator(root);

  // The language switch rebuilds the page. Slide the hero media in from the
  // old side so the dashboard panels visibly move between right and left.
  animateLanguageSwitch(root);

  const hero = root.querySelector('[data-hero]');
  const video = root.querySelector('[data-hero-video]');
  const toggle = root.querySelector('[data-video-toggle]');
  if (!hero || !video || !toggle) return;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Phones get the still photograph: a full-bleed clip costs data and battery
  // on a small screen without adding much.
  const smallScreen = window.matchMedia?.('(max-width: 767px)').matches;
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType || '');
  if (reduceMotion || saveData || smallScreen) {
    hero.classList.add('hero-static');
    toggle.hidden = true;
    return;
  }

  let userPaused = false;
  let disposed = false;

  const paint = (playing) => {
    toggle.setAttribute('aria-pressed', playing ? 'false' : 'true');
    toggle.querySelector('[data-video-label]').textContent = playing ? t('hero.videoPause') : t('hero.videoPlay');
    toggle.querySelector('[data-video-icon]').innerHTML = playing ? icon('pause', 'w-4 h-4') : icon('play', 'w-4 h-4');
  };

  const tryPlay = () => {
    if (disposed || userPaused) return;
    video.play?.().catch(() => hero.classList.add('hero-static'));
  };

  const onPlaying = () => { hero.classList.add('hero-video-on'); toggle.hidden = false; paint(true); };
  const onPause = () => paint(false);
  const onError = () => { hero.classList.add('hero-static'); toggle.hidden = true; };
  const onVisibility = () => {
    if (document.hidden) video.pause();
    else tryPlay();
  };
  const onClick = () => {
    if (video.paused) { userPaused = false; tryPlay(); }
    else { userPaused = true; video.pause(); }
  };

  video.addEventListener('playing', onPlaying);
  video.addEventListener('pause', onPause);
  video.addEventListener('error', onError);
  document.addEventListener('visibilitychange', onVisibility);
  toggle.addEventListener('click', onClick);

  detachVideo = () => {
    disposed = true;
    video.pause();
    video.removeAttribute('src');
    video.load?.();
    video.removeEventListener('playing', onPlaying);
    video.removeEventListener('pause', onPause);
    video.removeEventListener('error', onError);
    document.removeEventListener('visibilitychange', onVisibility);
    toggle.removeEventListener('click', onClick);
  };

  // Wait until the page has loaded and the LCP image has settled: the clip is
  // decoration and must never compete with the hero image for bandwidth.
  let startTimer = null;
  const start = () => {
    if (disposed) return;
    // The poster is only requested when the clip is actually used.
    video.poster = PHOTOS.heroPoster;
    video.src = PHOTOS.heroVideo;
    video.load?.();
    video.addEventListener('canplay', tryPlay, { once: true });
    tryPlay();
  };
  const schedule = () => { startTimer = setTimeout(start, 1200); };
  const onLoad = () => schedule();
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', onLoad, { once: true });

  const stopTimer = () => {
    clearTimeout(startTimer);
    window.removeEventListener('load', onLoad);
  };
  const previousDetach = detachVideo;
  detachVideo = () => {
    stopTimer();
    previousDetach();
  };
}

export function unmount() {
  detachVideo();
  stopRotator();
}

// A language switch re-renders the homepage, so the new hero starts in its
// final position. Start the media on the old side, force the start frame, then
// clear the inline style so the CSS transition carries it home. Runs only on
// the render that follows the switch; first load and navigation are untouched.
function animateLanguageSwitch(root) {
  const html = document.documentElement;
  if (html.dataset.langSwitch !== '1') return;
  delete html.dataset.langSwitch;
  const media = root.querySelector('.hero-media');
  if (!media) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const from = html.dir === 'rtl' ? '24%' : '-24%';
  media.style.transition = 'none';
  media.style.transform = `translateX(${from})`;
  void media.offsetWidth;
  media.style.transition = '';
  media.style.transform = '';
}

// --------------------------------------------------------------- hero headline
// "Grow Smarter." never moves; the benefit line below it fades out, lifts a
// little, and the next phrase fades in from below. One CSS transition and two
// class toggles, so it stays cheap on budget Android phones.
const PHRASE_HOLD_MS = 3600;
const SWAP_MS = 520;

function startHeroRotator(root) {
  const rotator = root.querySelector('[data-hero-rotator]');
  const items = rotator ? [...rotator.querySelectorAll('[data-hero-phrase]')] : [];
  // One phrase (or a reduced-motion request) means no rotation at all: the first
  // phrase simply stays put, which is also what a reader sees without JS.
  if (items.length < 2) return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  let index = 0;
  let timer = null;
  let swapTimer = null;
  let disposed = false;

  const advance = () => {
    if (disposed) return;
    const current = items[index];
    index = (index + 1) % items.length;
    const next = items[index];
    current.classList.remove('is-active');
    current.classList.add('is-leaving');
    next.classList.remove('is-leaving');
    next.classList.add('is-active');
    window.clearTimeout(swapTimer);
    swapTimer = window.setTimeout(() => current.classList.remove('is-leaving'), SWAP_MS);
    timer = window.setTimeout(advance, PHRASE_HOLD_MS);
  };

  const schedule = (delay) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(advance, delay);
  };

  // Stop the timer in a hidden tab; pick up again when the reader returns.
  const onVisibility = () => {
    if (document.hidden) window.clearTimeout(timer);
    else schedule(1200);
  };

  document.addEventListener('visibilitychange', onVisibility);
  schedule(PHRASE_HOLD_MS);

  return () => {
    disposed = true;
    window.clearTimeout(timer);
    window.clearTimeout(swapTimer);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

export function meta() {
  return {
    title: t('meta.homeTitle'),
    description: t('meta.homeDescription'),
    path: '/',
  };
}
