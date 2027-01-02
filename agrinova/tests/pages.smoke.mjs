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
// Node ka apna FormData jsdom ke form element ko nahi samajhta.
globalThis.FormData = window.FormData;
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
const { login, getCurrentUser, logout } = await import('../src/services/authService.js');
const DEMO_EMAILS = {
  farmer: 'farmer@agrinova.demo',
  buyer: 'buyer@agrinova.demo',
  storage_provider: 'storage@agrinova.demo',
  transport_provider: 'transport@agrinova.demo',
  admin: 'admin@agrinova.demo',
};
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
  await login(DEMO_EMAILS[role], 'unused');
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

// Crop advisor: submit the form once against the mock API, so the result view
// (probabilities, model badge, factors) actually runs, not just the empty state.
await login(DEMO_EMAILS.farmer, 'unused');
const advisorUser = await getCurrentUser();
try {
  const route = routes.find((r) => r.path === '/farmer/crop-recommendation');
  const page = await route.load();
  const root = document.getElementById('app');
  const ctx = { user: advisorUser, params: {}, query: {}, route, root, navigate() {}, refresh() {} };
  root.innerHTML = await page.render(ctx);
  page.mount(ctx);

  root.querySelector('#reco-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 100));

  const result = root.querySelector('#reco-result').innerHTML;
  if (!result.includes('Top crops')) throw new Error('result view did not render');
  if (!result.includes('Wheat') || !result.includes('75%')) throw new Error('top crop or probability missing');
  if (!result.includes('LogisticRegression')) throw new Error('model badge missing');
  if (!result.includes('in range')) throw new Error('factor range badge missing');
  if (result.includes('undefined%') || result.includes('undefined<')) throw new Error('result contains undefined');
  checked++;
} catch (error) {
  failures++;
  console.log(`  FAIL advisor submit: ${error.message}`);
}
await logout();

console.log(`\n${checked} page renders checked, ${failures} failed`);
process.exit(failures ? 1 : 0);
