// History router: real URLs such as  /farmer/dashboard.  The host must serve the
// app shell for every path (see public/_redirects and the README deployment note).
// A page module exports render(ctx) -> HTML string and optionally mount(ctx).
import { getCurrentUser } from '../services/authService.js';
import { ROLE_HOME } from '../config/constants.js';
import { canAccess } from '../auth/permissions.js';
import { destroyAllCharts } from '../components/charts.js';
import { loadingSkeleton, emptyState } from '../components/ui.js';
import { renderPublicLayout } from '../layouts/publicLayout.js';
import { renderAppLayout } from '../layouts/appLayout.js';
import { routes } from './routes.js';
import { applyMeta } from '../utils/seo.js';
import { esc } from '../utils/dom.js';
import { t } from '../services/language.js';

let renderToken = 0;
let pageUnmount = null;
const afterRenderHooks = [];

const cleanPath = (path) => {
  const trimmed = String(path || '').split('?')[0].replace(/\/+$/, '');
  return trimmed || '/';
};

export const currentPath = () => cleanPath(location.pathname);
export const currentQuery = () => Object.fromEntries(new URLSearchParams(location.search));

export const navigate = (path, { replace = false } = {}) => {
  const url = path || '/';
  const hasQuery = url.includes('?');
  if (!hasQuery && !location.search && currentPath() === cleanPath(url)) {
    refresh();
    return;
  }
  if (replace) history.replaceState({}, '', url);
  else history.pushState({}, '', url);
  renderCurrent();
};

function matchRoute(path) {
  for (const route of routes) {
    const names = [];
    const pattern = new RegExp('^' + route.path.replace(/:([a-zA-Z]+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    const match = path.match(pattern);
    if (match) {
      const params = Object.fromEntries(names.map((n, i) => {
        const raw = match[i + 1];
        try {
          return [n, decodeURIComponent(raw)];
        } catch {
          // Malformed escape (e.g. /marketplace/%E0%A4) must not crash the page.
          return [n, raw];
        }
      }));
      return { route, params };
    }
  }
  return null;
}

export function refresh() { return renderCurrent(); }

async function renderCurrent() {
  const token = ++renderToken;
  const app = document.getElementById('app');
  const path = currentPath();
  const user = await getCurrentUser();
  const matched = matchRoute(path);

  // Leave the previous page before any branch: a 404 or a redirect must not
  // keep its video, timers, charts or window listeners running in the background.
  pageUnmount?.();
  pageUnmount = null;
  destroyAllCharts();

  if (!matched) {
    try {
      const page = await import('../pages/public/notFound.js');
      app.innerHTML = renderPublicLayout(user, await page.render({ user, path }));
    } catch {
      app.innerHTML = renderPublicLayout(user, `
        <div class="max-w-lg mx-auto px-6 py-24">
          ${emptyState({ icon: 'mapPin', title: t('Page not found'), text: t('“{path}” does not exist in AgriNova.', { path }), actionHtml: `<a class="btn btn-primary" href="/">${esc(t('Back to homepage'))}</a>` })}
        </div>`);
    }
    applyMeta({ path: '/404', noindex: true });
    window.scrollTo({ top: 0 });
    return;
  }

  const { route, params } = matched;

  if (!canAccess(route, user)) {
    if (!user) {
      sessionStorage.setItem('agrinova.afterLogin', path);
      location.replace('/login');
    } else {
      location.replace(ROLE_HOME[user.role]);
    }
    return;
  }
  if (route.guestOnly && user) {
    location.replace(ROLE_HOME[user.role]);
    return;
  }

  const ctx = { user, params, query: currentQuery(), route, root: null, navigate, refresh };

  try {
    const page = await route.load();
    if (token !== renderToken) return;

    const useAppLayout = route.layout === 'app' || (route.layout === 'auto' && user);
    const layout = useAppLayout ? renderAppLayout : renderPublicLayout;
    app.innerHTML = layout(user, loadingSkeleton(), route);
    const content = app.querySelector('[data-page-content]');
    ctx.root = content;

    const html = await page.render(ctx);
    if (token !== renderToken) return;
    content.innerHTML = html;
    const pageTitle = typeof page.title === 'function' ? page.title(ctx) : null;
    const pageMeta = typeof page.meta === 'function' ? page.meta(ctx) : null;
    applyMeta({
      path,
      title: pageMeta?.title ?? pageTitle ?? (route.title ? t(route.title) : undefined),
      description: pageMeta?.description ?? route.meta?.description,
      image: pageMeta?.image,
      noindex: pageMeta?.noindex ?? route.noindex ?? useAppLayout,
      type: /^\/marketplace\/.+/.test(path) ? 'article' : 'website',
    });
    window.scrollTo({ top: 0 });
    await page.mount?.(ctx);
    if (token === renderToken) pageUnmount = typeof page.unmount === 'function' ? page.unmount : null;
    if (token === renderToken) {
      afterRenderHooks.forEach((hook) => { try { hook(ctx); } catch (e) { console.error(e); } });
      startMotion();
    }
  } catch (error) {
    console.error(error);
    const box = document.querySelector('[data-page-content]') ?? app;
    box.innerHTML = `<div class="max-w-lg mx-auto py-16">${emptyState({
      icon: 'alert', title: t('Something went wrong'), text: error.message || t('This page could not be loaded.'),
      actionHtml: `<a class="btn btn-primary" href="/">${esc(t('Back to homepage'))}</a>`,
    })}</div>`;
  }
}

// ---------------------------------------------------------------- motion
function startMotion() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = document.querySelectorAll('.reveal:not(.in)');
  if (reduce) { reveal.forEach((el) => el.classList.add('in')); return; }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    reveal.forEach((el, i) => { el.style.transitionDelay = `${Math.min(i, 6) * 45}ms`; observer.observe(el); });
  } else {
    reveal.forEach((el) => el.classList.add('in'));
  }

  // Animated statistics: count from 0 to the value in data-count.
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target) || target === 0) return;
    const raw = el.textContent.trim();
    const suffix = raw.replace(/[\d,.]/g, '').slice(0, 3);
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const value = Math.round(target * eased);
      el.textContent = `${value.toLocaleString('en-PK')}${raw.includes('%') ? '%' : ''}${suffix && !raw.includes('%') ? '' : ''}`;
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = raw;
    };
    requestAnimationFrame(step);
  });
}

export const onAfterRender = (hook) => afterRenderHooks.push(hook);

export function startRouter() {
  // Old #/ links (bookmarks, messages already shared) become real paths.
  if (location.hash.startsWith('#/')) {
    const legacy = location.hash.slice(1);
    history.replaceState({}, '', legacy);
  }

  // One delegated listener turns every internal link into a client-side change,
  // while modifier-clicks and new tabs still open a real URL.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download')) return;
    const href = link.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//')) return;
    const url = new URL(link.href, location.origin);
    if (url.origin !== location.origin) return;
    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });

  window.addEventListener('popstate', renderCurrent);
  return renderCurrent();
}
