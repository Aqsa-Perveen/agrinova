# AgriNova Changelog

All notable changes to the AgriNova project. Versions follow semantic versioning
(`MAJOR.MINOR.PATCH`): a patch fixes bugs, a minor version adds backward-compatible features,
a major version changes the product in a way that needs migration.

This file was compiled on **30 November 2026** from the project's own files, the release archives in
the project folder and direct comparison of those archives with the current source. Where the
evidence does not exist, it is labelled as unverified instead of being guessed.

---

## Version 2.2.0 — 24 December 2026 (Phase 9: crop advisor ML, Urdu, audit fixes)

**Date:** 7 December 2026 (audit follow-up 24 December 2026)
**Scope:** trained crop model behind the backend, rule-engine fallback, model-info panel.

### Added

- **Trained crop advisor.** `backend/src/integrations/mlClient.js` is the only code that talks to
  the Python service in `ml/` (native `fetch`, `AbortController`, `ML_TIMEOUT_MS`). The API tries
  the model first and saves the run with `engine = ml`, `model_version` and `model_used`
  (`full` or `weather_only`).
- **Rules fallback.** If the ML service is down, times out or answers 5xx, the same request is
  answered by the ported rule engine (`engine = rules`) and the response says so in `notes` and
  `engine.isTrainedModel`. A 4xx from ML becomes a 400 with the model's own message; it never hides
  behind the fallback.
- **`GET /api/v1/recommendations/model-info`.** Proxies the model metadata for the "About this
  advisor" panel (name, version, accuracy, training rows, synthetic-only crops). Returns 200 with
  a rules description when ML is down.
- **Health shows ML.** `GET /api/v1/health` now includes `ml: up | down` (30-second cache). ML being
  down does not make the API unhealthy.
- **Weather-only requests.** The advisor form has "I don't know my soil values"; it hides the four
  soil fields and the server uses the weather-only model, with lower confidence.

### Changed

- **Rainfall is now monthly.** The form asks for "Average monthly rainfall in the growing season
  (mm)", matching the model. The fallback multiplies it by each crop's growing months.
- **Result view.** Top three crops with probability bars, confidence badge, model name and version,
  value-vs-typical-range factors, model notes, and a clear amber banner when the estimate came from
  the rule engine.
- **OpenAPI** is at 0.9.0 with the new endpoint and response schemas.
- **`scripts/start-dev.ps1`** opens the ML, backend and frontend terminals together.
- **Urdu interface.** English / Urdu switch with right-to-left layout, Urdu font, translated option
  lists, number/unit formatting, page metadata and chart direction. Backend messages and
  notification titles are translated on display. See KNOWN_ISSUES.md for what remains English.
- **Audit fixes (24 December 2026).** Hardened review locks and refresh rotation, clearer client
  error statuses, dashboard/search/notification fixes, cross-origin upload and cookie settings,
  deployment guide, unused photos removed (46 files, 7.3 MB), lint cleanup.

### Verified

- `npm run build` passed; `npm run test:logic` 45/45; `npm run test:pages` 92 renders, 0 failed
  (including one real advisor form submit against the mock API).
- New backend suite `tests/recommendations.ml.test.js`: 9/9 with a real stub HTTP ML server
  (success shape, weather-only, 422→400, timeout fallback, 5xx fallback, partial soil 422,
  model-info up/down, health up/down, farmer-only).
- Not verified in this environment: the full database-backed backend suite and a browser
  click-through, because no MySQL server was running here.

---

## Version 2.1.1 — 30 November 2026
**Scope:** homepage layout fix, public page contrast, unused media removed.

### Fixed

- **The homepage stat strip no longer covers the hero video.** The strip of four numbers (live
  listings, tonnes on the market, farmers selling, average price) was pulled 48px up into the hero
  by a negative top margin, so it sat on top of the background video and could hide the dashboard
  panels behind it. It now follows the hero with a 40px gap. The cards themselves are unchanged:
  same white panels, divider lines, rounded corners and shadow, and the same four values.

- **About, Privacy and Terms are readable again.** The shared `.display` and `.lead` typography
  was hard-coded to white because it was written for the dark hero. Those three pages print the
  same classes on the pale page background, so their headline and intro came out almost invisible.
  The white palette now applies only inside a hero (`.hero-home`, `.page-hero`); on a light page
  the headline uses the ink colour and the intro a dark green-grey. The small “eyebrow” pill on
  those pages also moved to the green-on-pale style already used elsewhere in the project.
    No markup, route, layout or behaviour changed.

### Changed

- **Unused video files removed.** `hero-fields.mp4` and the superseded full-size
  `hero-dashboard.mp4` were not referenced by any page — the homepage hero loads
  `hero-dashboard-1600.mp4` — so they were removed with their unused poster images. The four clips
  still in use (homepage hero, sign-in/registration panel, marketplace header, farmer dashboard
  header) are linked and unchanged. The unused `PHOTOS.video` / `PHOTOS.poster` entries and one
  stale service-worker precache line were removed with them.

---

## Version 2.1.0 — Current Master Release

**Date:** 30 November 2026
**Scope:** release preparation, real page URLs, legal pages, listing sharing, project documentation.

Everything below was checked in the current source tree on release day: the build passes, the
services-layer tests pass, and every screen renders in the automated smoke test.

### Added

- **Real page URLs.** The app now uses normal paths (`/marketplace`, `/marketplace/hv_01`,
  `/farmer/dashboard`) instead of `#/...` hash fragments, so a link can be copied, bookmarked,
  shared on WhatsApp and indexed by search engines as a real address.
- **Legacy link migration.** A previously shared `#/marketplace` link is converted to
  `/marketplace` on load with `history.replaceState`, so old links keep working.
- **About page** (`/about`), **Privacy policy** (`/privacy`) and **Terms of use** (`/terms`),
  written to describe what this demo actually does: browser-only data, simulated accounts, a
  rule-based crop advisor, no payments and no real document verification.
- **Footer and navigation links** to About, Privacy and Terms (desktop navigation, mobile menu and
  the footer bottom bar).
- **Per-page SEO entries** for the three new pages, with real absolute canonical URLs in
  `src/utils/seo.js`.
- **Sitemap entries** for `/about`, `/privacy` and `/terms`.
- **WhatsApp share button on every listing detail page.** It opens WhatsApp with a prefilled
  message containing the crop, grade, available quantity, price per unit, village/district and a
  link back to that listing. It is a plain link (`https://wa.me/?text=...`) — no API, no script,
  no tracking.
- **`public/_redirects`** so Netlify and Cloudflare Pages serve the app shell for deep links.
- **README section "Deploying with real URLs"** with the Apache and nginx rewrite rules needed by
  other hosts.
- A `share` icon in `src/utils/icons.js`.

### Improved

- **All internal links converted** from `#/...` to real paths across the source, `index.html`,
  `public/404.html` and the sitemap.
- **Navigation active states** in the public and signed-in layouts now compare against
  `location.pathname` instead of the hash.
- **`vite.config.js` base is now `/`**, so assets load correctly on a deep link such as
  `/marketplace/hv_01` instead of resolving relative to the wrong folder.
- **Canonical URLs** are absolute real paths; query strings and trailing slashes are normalised.
- **Sign-in redirects** (`location.replace('/login')`, role home pages) are path based.

### Fixed

- Deep links opened directly in the browser now render the right page and load their assets
  (previously the hash router never sent that path to the server at all).
- Redirects after sign-in, registration, settings and provider-service actions no longer write a
  hash fragment.
- Landing-page photo tiles pointed at `#` style links; they now point at real pages.
- The page smoke test was updated for the real URL scheme, and the routing behaviour was verified
  with a jsdom check (client-side navigation, canonical tag, legacy hash redirect, unknown path →
  404 with `noindex, follow`).

### Changed

- **Routing model:** hash router → History API router (`pushState` / `popstate`), with a delegated
  click handler that keeps modifier-clicks and new tabs opening real URLs.
- **Version:** `2.0.0-stage2` → **`2.1.0`** in `package.json` and `package-lock.json`.
- **Styles:** three small additions for long-form pages (`.policy-body`, `.policy-body ul`,
  `.link`). The existing design tokens, typography and components are unchanged.
- **Documentation:** `CHANGELOG.md`, `AI_CHANGE_LOG.md`, `PROJECT_TIMELINE.md`,
  `KNOWN_ISSUES.md` and `WHAT-CHANGED.txt` added.

### Known Limitations

- **No backend.** Data lives in the browser's `localStorage` and sign-in is simulated, so data is
  per device and disappears if site data is cleared.
- **Per-listing social preview cards are not possible without a server.** The listing detail page
  does not generate its own Open Graph tags (verified in the source), so WhatsApp and Facebook show
  the site's default preview image and title even though the shared link and message are correct.
- **Deployment needs a rewrite rule.** On a host without SPA fallback a deep link shows the host's
  404 page. Apache/nginx rules exist only as documentation; no `.htaccess` or nginx file is shipped.
- **`SITE_URL` is a placeholder** (`https://agrinova.pk` in `src/utils/seo.js`). It must be changed
  to the real domain before canonical links and share messages are published.
- **No real-browser visual check was performed for this release.** Verification was done with the
  production build, the services tests, a jsdom render test and a jsdom routing check.
- Full list in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

## Previous Development Phase 2 — Stage 2: complete UI/UX redesign and the video layer

**Dates:** 28–29 November 2026 (confirmed from the timestamps inside the two Stage 2 archives).
**Evidence:** `AgriNova-Stage2-Redesign.zip` (files dated 28 Nov 04:22 – 29 Nov 16:51) and
`AgriNova-Stage2-HeroVideo-Auth-2026-11-29.zip` (built 29 Nov 18:24, one new file:
`public/media/hero-auth.mp4`). The design decisions are documented in `REDESIGN_NOTES.md`.

### Added

- **One design system for the whole product:** forest green / agriculture green / lime / gold /
  cream tokens, Fraunces display type, Plus Jakarta Sans UI type, soft-shadow cards, glass
  surfaces, status badges and shared components (`.card`, `.btn`, `.badge`, `.field`, `.tabs`,
  `.page-hero`, `.market-card`, `.photo-tile`, `.modal-*`, `.toast`, `.stat`, `.table`, `.reveal`).
- **Every screen rebuilt:** homepage, sign-in, registration, the marketplace and listing detail,
  and all internal pages — harvests, inquiries, storage, transport, bookings, shared logistics,
  calculator, crop advisor, buyer pages, nine admin pages, profile, notifications and settings.
- **Photography system:** photographic hero band on every screen, 27 distinct page banner images,
  nine crop photographs and the provider registration banners; all exported at three widths in
  AVIF and WebP.
- **Background video layer:** a generated 12-second seamless golden-hour loop for the homepage
  (`hero-dashboard.mp4` at both 1920×1080 and a 1600×900 site version), `hero-auth.mp4` cropped for
  the tall sign-in/registration panel, plus `market-loop.mp4` and `harvest-loop.mp4`. Every clip is
  muted, silent, lazy, has a visible pause control and a still photograph underneath, and is never
  loaded on phones, with `prefers-reduced-motion`, with Data Saver, or on 2G.
- **Installable web app:** web manifest, icons, service worker with an offline page, and a friendly
  404 page.
- **SEO foundation:** per-page titles, descriptions, canonical links, Open Graph and Twitter tags,
  `Organization` + `WebSite` structured data, `sitemap.xml` and `robots.txt`.
- **Self-hosted fonts** (two WOFF2 files) so no third-party request is made.
- **Test suite:** `tests/logic.test.mjs` (services layer) and `tests/pages.smoke.mjs` (jsdom page
  render).
- **Design and video notes:** `REDESIGN_NOTES.md`.

### Improved

- Signed-in shell: sidebar with role groups, sticky top bar with breadcrumbs, Home shortcut,
  notification bell with unread badge, profile dropdown, mobile drawer and a five-item bottom bar.
- Dashboards: photographic welcome banners, role statistics, capacity-utilisation bars, booking and
  harvest charts, approval queues, activity feeds and quick links.
- Accessibility: skip link, `aria-current` navigation, labelled icon buttons, keyboard-closable
  drawer, visible focus states, and all motion disabled under `prefers-reduced-motion: reduce`.
- Forms: inline validation, confirm dialogs, toasts and empty states.
- Marketplace: instant search, crop/province/category/price filters, five sort orders and photo-led
  cards.

### Fixed

- Icons can no longer silently fail: the previous `lucide` dependency was replaced with inline SVGs
  in `src/utils/icons.js`.

### Changed

- Architecture kept Vite + vanilla JavaScript, with a `src/services/` layer that pages call instead
  of touching storage directly, so a real REST API can replace it later without touching pages.
- 16 bundled photographs replaced remote imagery; every asset is served locally.

### Known Limitations (as of the end of Phase 2)

- The app still used `#/...` hash routes, so pages had no real, shareable URLs and canonical links
  could not point at a page.
- No legal pages, no sharing, no per-listing metadata.
- No backend, no payments, no SMS or email delivery.

---

## Previous Development Phase 1 — Initial AgriNova front end

**Dates:** not verified. No archive, commit or dated record of this phase exists in the project or
its folders, so the dates are unknown and are not estimated here.

**Evidence:** indirect only — the project's own documentation and the code that Phase 2 replaced.
`README.md` and `REDESIGN_NOTES.md` describe the earlier version as the same product with the same
routes, roles and workflows, before the redesign; the Stage 2 notes record that the previous
`lucide` icon package was dropped, and the Stage 2 archive shows the hash-based router that
Phase 1 used.

### Added (historical, not independently verified)

- The original application shell and the five roles (farmer, buyer, storage provider, transport
  provider, administrator) with role-based menus and route guards.
- The core workflows: registration and simulated sign-in, harvest records, marketplace listings,
  buyer inquiries, storage and transport bookings with capacity checks, shared logistics, the
  sell-or-store calculator and the rule-based crop advisor.
- Two-level approval: provider registration approval, then service-listing approval.
- Notifications, admin user management, approvals, reports and platform activity.
- The first design pass, and a `lucide` icon dependency.

### Known Limitations (historical)

- No dated record of this phase, so its exact feature list cannot be confirmed beyond what the
  later documentation states.
- The visual design was replaced wholesale in Phase 2; nothing from it should be restored on top of
  the current version.

---

## Versioning policy going forward

| Change | Version bump | Example |
|---|---|---|
| Bug fix, copy fix, small accessibility fix | PATCH | 2.1.1 |
| New backward-compatible feature or page | MINOR | 2.2.0 |
| Redesign, data model or workflow overhaul | MAJOR | 3.0.0 |

Every release should: update `version` in `package.json` and `package-lock.json`, add a section at
the top of this file, run `npm run build`, `npm run test:logic` and `npm run test:pages`, and
archive the result with the version and date in the file name.
