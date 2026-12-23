// Friendly offline page: shown by the service worker fallback and reachable at #/offline.
import { icon } from '../../utils/icons.js';
import { t } from '../../services/language.js';

export function render() {
  return `
  <section class="max-w-[720px] mx-auto px-6 py-16 sm:py-24">
    <div class="card card-pad text-center">
      <div class="empty-ico mx-auto" aria-hidden="true">${icon('refresh')}</div>
      <span class="eyebrow mt-4" style="color:#1B7038;background:#EDF7EF;border-color:#CBEBCC">${icon('info')} ${t('Connection lost')}</span>
      <h1 class="text-[clamp(26px,4.5vw,38px)] leading-tight mt-4 text-forest">${t('You are offline right now.')}</h1>
      <p class="text-[15px] text-stone-600 mt-3 leading-relaxed mx-auto max-w-md">
        ${t('Live listings, bookings and inquiries need a connection. Anything you already saved stays in this browser, so you can reconnect and carry on where you left off.')}
      </p>
      <div class="flex flex-wrap gap-3 justify-center mt-7">
        <button class="btn btn-primary" data-retry>${icon('refresh')} ${t('Try again')}</button>
        <a class="btn btn-outline" href="/">${icon('home')} ${t('Go to homepage')}</a>
      </div>
      <p class="text-[12px] text-stone-500 mt-5" data-network-status role="status">${t('Checking your connection…')}</p>
    </div>
  </section>`;
}

let stopWatching = null;

export function mount({ root }) {
  const status = root.querySelector('[data-network-status]');
  const paint = () => {
    if (!status) return;
    status.textContent = navigator.onLine
      ? t('You are back online. Reload the page for live data.')
      : t('No connection detected. We will keep this page open until you are back.');
  };
  paint();
  window.addEventListener('online', paint);
  window.addEventListener('offline', paint);
  stopWatching = () => {
    window.removeEventListener('online', paint);
    window.removeEventListener('offline', paint);
    stopWatching = null;
  };
  root.querySelector('[data-retry]')?.addEventListener('click', () => window.location.reload());
}

export function unmount() {
  stopWatching?.();
}

export function meta() {
  return { title: t('You are offline'), noindex: true, path: '/offline' };
}
