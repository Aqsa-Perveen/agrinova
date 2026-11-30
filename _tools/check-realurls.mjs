// Verifies real URLs without a browser: routing, link interception, legacy #/
// links, canonical tags, the legal pages and the WhatsApp share link.
import { JSDOM } from '/workspace/chats/d2370986d41200509138aaeb/agrinova/node_modules/jsdom/lib/api.js';

const dom = new JSDOM('<!doctype html><html><head></head><body><div id="app"></div></body></html>', {
  url: 'http://localhost:3000/',
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
globalThis.sessionStorage = window.sessionStorage;
globalThis.location = window.location;
globalThis.history = window.history;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
globalThis.CustomEvent = window.CustomEvent;
globalThis.Node = window.Node;
globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
window.matchMedia = globalThis.matchMedia;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.scrollTo = () => {};
window.HTMLCanvasElement.prototype.getContext = () => null;

const { initDatabase } = await import('../agrinova/src/services/db.js');
const { startRouter, currentPath, navigate } = await import('../agrinova/src/router/router.js');
initDatabase();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = {};

await startRouter();
await wait(120);
out.home = {
  path: currentPath(),
  title: document.title,
  canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
  h1: document.querySelector('h1')?.textContent.trim().replace(/\s+/g, ' '),
};
out.homeFooterLegal = [...document.querySelectorAll('footer a')]
  .map((a) => a.getAttribute('href'))
  .filter((h) => ['/about', '/privacy', '/terms'].includes(h));

// Internal link click must change the URL, not just the view.
const link = document.createElement('a');
link.href = '/about';
document.body.appendChild(link);
const clickEvent = new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
link.dispatchEvent(clickEvent);
await wait(150);
out.clickToAbout = {
  path: currentPath(),
  url: window.location.pathname,
  prevented: clickEvent.defaultPrevented,
  title: document.title,
  canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
  h1: document.querySelector('h1')?.textContent.trim().replace(/\s+/g, ' '),
};

// Privacy and terms render with their own metadata.
for (const path of ['/privacy', '/terms']) {
  navigate(path);
  await wait(150);
  out[path] = {
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    sections: document.querySelectorAll('.policy-body').length,
    metaNoindex: document.querySelector('meta[name="robots"]')?.getAttribute('content'),
  };
}

// A #/ link from an old message becomes a real path.
window.history.replaceState({}, '', '/#/marketplace');
startRouter();
await wait(150);
out.legacyHash = { path: currentPath(), url: window.location.pathname };

// Listing page: prefilled WhatsApp share link.
const listing = await import('../agrinova/src/pages/marketplace/listingDetail.js');
const listingHtml = await listing.render({ params: { id: 'hv_01' }, user: null });
const shareHref = listingHtml.match(/href="(https:\/\/wa\.me\/[^"]+)"/)?.[1];
out.share = shareHref
  ? {
      href: shareHref,
      text: decodeURIComponent(shareHref.split('text=')[1] ?? ''),
      hasTargetBlank: /href="https:\/\/wa\.me\/[^"]+" target="_blank"/.test(listingHtml),
      label: listingHtml.includes('Share on WhatsApp'),
    }
  : null;

// Deep-link render: /marketplace loads the marketplace page, not 404.
navigate('/marketplace');
await wait(200);
out.deepMarketplace = {
  title: document.title,
  canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
  cards: document.querySelectorAll('.card').length,
};

// Unknown path still falls back to the 404 page and stays noindex.
navigate('/this-path-does-not-exist');
await wait(200);
out.notFound = {
  title: document.title,
  robots: document.querySelector('meta[name="robots"]')?.getAttribute('content'),
};

console.log(JSON.stringify(out, null, 2));
