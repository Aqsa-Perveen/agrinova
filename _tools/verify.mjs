import { createRequire } from 'node:module';
const require = createRequire('/tmp/tools/index.cjs');
const puppeteer = require('puppeteer');

const BASE = 'http://127.0.0.1:4173/';
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok), detail }); console.log(); };

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
});

const errors = [];
async function newPage(viewport = { width: 1440, height: 900 }, media = []) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  if (media.length) await page.emulateMediaFeatures(media);
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('requestfailed', (req) => errors.push(`REQFAIL ${req.url()} ${req.failure()?.errorText}`));
  page.on('response', (res) => { if (res.status() >= 400) errors.push(`HTTP ${res.status()} ${res.url()}`); });
  return page;
}

// ---------------------------------------------------------------- desktop hero
{
  const page = await newPage();
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.hero-home h1');
  await new Promise((r) => setTimeout(r, 3000));
  const state = await page.evaluate(() => {
    const v = document.querySelector('[data-hero-video]');
    const toggle = document.querySelector('[data-video-toggle]');
    return {
      src: v.getAttribute('src') || '',
      paused: v.paused,
      ready: v.readyState,
      toggleHidden: toggle.hidden,
      pressed: toggle.getAttribute('aria-pressed'),
      label: toggle.textContent.trim(),
    };
  });
  check('desktop video loads', state.src.includes('hero-fields.mp4') && state.ready > 0, JSON.stringify(state));
  check('desktop video plays', state.paused === false);
  check('pause button visible', state.toggleHidden === false && state.pressed === 'false');

  await page.evaluate(() => document.querySelector('[data-video-toggle]').click());
  await new Promise((r) => setTimeout(r, 400));
  const paused = await page.evaluate(() => {
    const v = document.querySelector('[data-hero-video]');
    const t = document.querySelector('[data-video-toggle]');
    return { paused: v.paused, pressed: t.getAttribute('aria-pressed'), label: t.textContent.trim() };
  });
  check('pause button pauses', paused.paused === true && paused.pressed === 'true' && /Play/.test(paused.label), JSON.stringify(paused));
  await page.evaluate(() => document.querySelector('[data-video-toggle]').click());
  await new Promise((r) => setTimeout(r, 400));
  const resumed = await page.evaluate(() => !document.querySelector('[data-hero-video]').paused);
  check('pause button resumes', resumed);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow (desktop)', overflow <= 1, `overflow=${overflow}`);

  // Skip link: first Tab should reach it, Enter moves focus to <main>.
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.keyboard.press('Tab');
  const skipFocused = await page.evaluate(() => document.activeElement?.hasAttribute('data-skip'));
  await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 200));
  const skipResult = await page.evaluate(() => ({ id: document.activeElement?.id, hash: location.hash }));
  check('skip link is first tab stop', skipFocused);
  check('skip link focuses main', skipResult.id === 'main' && (skipResult.hash === '' || skipResult.hash === '#/'), JSON.stringify(skipResult));

  const meta = await page.evaluate(() => ({
    title: document.title,
    desc: document.querySelector('meta[name="description"]')?.content || '',
    canonical: document.querySelector('link[rel="canonical"]')?.href || '',
    og: document.querySelector('meta[property="og:image"]')?.content || '',
    jsonld: document.querySelectorAll('script[type="application/ld+json"]').length,
    manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href') || '',
  }));
  check('home SEO tags', meta.title.includes('AgriNova') && meta.desc.length > 80 && meta.canonical.endsWith('/') && meta.og.includes('og-default') && meta.jsonld === 1 && meta.manifest.includes('manifest'), JSON.stringify(meta));
  await page.close();
}

// ---------------------------------------------------------------- mobile + motion
{
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.hero-home h1');
  await new Promise((r) => setTimeout(r, 2000));
  const mobile = await page.evaluate(() => ({
    src: document.querySelector('[data-hero-video]').getAttribute('src') || '',
    toggleHidden: document.querySelector('[data-video-toggle]').hidden,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    heroHeight: Math.round(document.querySelector('.hero-home').getBoundingClientRect().height),
  }));
  check('mobile uses static hero', mobile.src === '' && mobile.toggleHidden === true, JSON.stringify(mobile));
  check('no horizontal overflow (390px)', mobile.overflow <= 1, `overflow=${mobile.overflow}`);
  await page.close();
}
{
  const page = await newPage({ width: 1440, height: 900 }, [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.hero-home h1');
  await new Promise((r) => setTimeout(r, 1500));
  const rm = await page.evaluate(() => ({
    videoDisplay: getComputedStyle(document.querySelector('[data-hero-video]')).display,
    toggleHidden: document.querySelector('[data-video-toggle]').hidden,
    src: document.querySelector('[data-hero-video]').getAttribute('src') || '',
  }));
  check('reduced motion: no video', rm.toggleHidden === true && rm.src === '' && rm.videoDisplay === 'none', JSON.stringify(rm));
  await page.close();
}

// ---------------------------------------------------------------- marketplace + SEO
{
  const page = await newPage();
  await page.goto(BASE + '#/marketplace', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.market-card');
  const mp = await page.evaluate(() => ({
    title: document.title,
    desc: document.querySelector('meta[name="description"]')?.content || '',
    canonical: document.querySelector('link[rel="canonical"]')?.href || '',
    labels: [...document.querySelectorAll('#mq,#crop,#province,#maxPrice,#sort')].map((el) => el.getAttribute('aria-label') || document.querySelector(`label[for="${el.id}"]`)?.textContent.trim() || ''),
    live: document.querySelector('[aria-live="polite"]') !== null,
    counts: document.querySelectorAll('.market-card').length,
  }));
  check('marketplace unique SEO', mp.title.includes('Marketplace') && mp.desc.includes('wheat') && mp.canonical.includes('/marketplace'), JSON.stringify({ title: mp.title, canonical: mp.canonical }));
  check('marketplace filters labelled', mp.labels.length === 5 && mp.labels.every(Boolean), JSON.stringify(mp.labels));
  check('marketplace result count is live', mp.live);

  await page.evaluate(() => document.querySelector('.market-card a').click());
  await page.waitForFunction(() => /Grade|from /.test(document.querySelector('h1')?.textContent || ''));
  const detail = await page.evaluate(() => ({
    title: document.title,
    desc: document.querySelector('meta[name="description"]')?.content || '',
    canonical: document.querySelector('link[rel="canonical"]')?.href || '',
    h1: document.querySelector('h1')?.textContent.trim(),
    ogType: document.querySelector('meta[property="og:type"]')?.content,
  }));
  check('listing detail has unique SEO', detail.title.includes(detail.h1.split(' from ')[0].slice(0, 6)) && detail.desc.length > 60 && detail.canonical.includes('/marketplace/') && detail.ogType === 'article', JSON.stringify(detail));
  await page.close();
}

// ---------------------------------------------------------------- login errors + a11y
{
  const page = await newPage();
  await page.goto(BASE + '#/login', { waitUntil: 'networkidle2' });
  await page.waitForSelector('#login-form');
  await page.evaluate(() => document.querySelector('#login-form button[type="submit"]').click());
  await new Promise((r) => setTimeout(r, 300));
  const form = await page.evaluate(() => {
    const email = document.querySelector('#f-email');
    return {
      invalid: email.getAttribute('aria-invalid'),
      describedby: email.getAttribute('aria-describedby'),
      error: document.querySelector('#err-email')?.textContent || '',
      errorVisible: !document.querySelector('#err-email')?.classList.contains('hidden'),
      focused: document.activeElement?.id,
      label: document.querySelector('label[for="f-email"]')?.textContent.trim(),
      liveRegion: document.querySelector('.toast-stack')?.getAttribute('aria-live'),
    };
  });
  check('login validation is linked with aria-describedby', form.invalid === 'true' && form.describedby?.includes('err-email') && form.errorVisible && form.error.includes('email'), JSON.stringify(form));
  check('login error moves focus to field', form.focused === 'f-email');
  check('every field has a label', Boolean(form.label));
  check('toast live region exists', form.liveRegion === 'polite');
  await page.close();
}

// ---------------------------------------------------------------- 404 + offline + a11y basics
for (const [name, hash, needle] of [['404', '#/does-not-exist', 'not on the map'], ['offline', '#/offline', 'offline']]) {
  const page = await newPage();
  await page.goto(BASE + hash, { waitUntil: 'networkidle2' });
  await page.waitForSelector('h1');
  const info = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent || '',
    robots: document.querySelector('meta[name="robots"]')?.content || '',
    imgsWithoutAlt: document.querySelectorAll('img:not([alt])').length,
    unnamedButtons: [...document.querySelectorAll('button')].filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label'))).length,
  }));
  check(`${name} page renders`, info.h1.toLowerCase().includes(needle), JSON.stringify(info));
  check(`${name} is noindex`, info.robots.includes('noindex'));
  check(`${name}: all images have alt`, info.imgsWithoutAlt === 0);
  check(`${name}: all buttons named`, info.unnamedButtons === 0);
  await page.close();
}

// ---------------------------------------------------------------- all routes load
{
  const page = await newPage();
  const routeFailures = [];
  page.on('pageerror', (err) => routeFailures.push(err.message));
  for (const hash of ['#/', '#/marketplace', '#/login', '#/register', '#/register/storage_provider']) {
    await page.goto(BASE + hash, { waitUntil: 'networkidle2' });
    await page.waitForSelector('main');
    const h1 = await page.evaluate(() => document.querySelector('h1')?.textContent.trim() || '');
    if (!h1) routeFailures.push(`${hash}: no h1`);
  }
  check('public routes render an h1', routeFailures.length === 0, routeFailures.join('; '));
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ' :: ' + r.detail}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (errors.length) console.log('console errors:', [...new Set(errors)].slice(0, 10));
process.exit(failed.length ? 1 : 0);
