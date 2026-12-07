// Renders every page module in a jsdom document and fails on any thrown error.
//
// The pages now call the REST API, so this test installs a small in-memory mock
// of that API before the services are imported. No server, database or network
// is needed. Run with:  node tests/pages.smoke.mjs
import { JSDOM } from 'jsdom';
import { installMockApi } from './mockApi.mjs';

const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
  url: 'http://localhost:3000/',
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
globalThis.sessionStorage = window.sessionStorage;
globalThis.location = window.location;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Event = window.Event;
globalThis.CustomEvent = window.CustomEvent;
globalThis.Node = window.Node;
globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
window.matchMedia = globalThis.matchMedia;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;

const mock = installMockApi();
const { loginAsDemo, getCurrentUser, logout } = await import('../src/services/authService.js');
const { routes } = await import('../src/router/routes.js');

const paramsFor = (path) => {
  if (path.startsWith('/marketplace/')) return { id: mock.db.harvests.find((h) => h.listingStatus === 'published')?.id ?? 'hv_01' };
  if (path.startsWith('/register/')) return { role: path.split('/')[2] };
  return {};
};

const roles = ['farmer', 'buyer', 'storage_provider', 'transport_provider', 'admin'];
let checked = 0;
let failures = 0;

for (const role of roles) {
  await loginAsDemo(role);
  const user = await getCurrentUser();
  for (const route of routes) {
    if (route.roles && !route.roles.includes(user.role)) continue;
    if (route.guestOnly) continue;
    try {
      const page = await route.load();
      const html = await page.render({
        user, params: paramsFor(route.path), query: {}, route,
        root: document.getElementById('app'), navigate() {}, refresh() {},
      });
      if (typeof html !== 'string' || html.trim().length < 40) throw new Error('page returned no markup');
      if (html.includes('undefined%') || html.includes('>undefined<')) throw new Error('markup contains undefined');
      checked++;
    } catch (error) {
      failures++;
      console.log(`  FAIL ${role} ${route.path}: ${error.message}`);
    }
  }
  await logout();
}

// Public pages as a guest.
for (const route of routes.filter((r) => !r.roles)) {
  try {
    const page = await route.load();
    const html = await page.render({ user: null, params: paramsFor(route.path), query: {}, route, root: document.getElementById('app'), navigate() {}, refresh() {} });
    if (typeof html !== 'string' || html.trim().length < 40) throw new Error('page returned no markup');
    checked++;
  } catch (error) {
    failures++;
    console.log(`  FAIL guest ${route.path}: ${error.message}`);
  }
}

console.log(`\n${checked} page renders checked, ${failures} failed`);
process.exit(failures ? 1 : 0);
