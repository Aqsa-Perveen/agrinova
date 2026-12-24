# AgriNova — Known Issues and Limitations

Release checked: **2.2.0**, 24 December 2026 (re-audit follow-up).

Every item below was checked in the source on release day; nothing here is copied from an old
document without verification. Items are grouped by severity:

- **High** — could lose data or mislead a real user.
- **Medium** — visible gap that a user or reviewer will notice.
- **Low** — cosmetic, operational or maintenance concern.
- **Not verified** — a check that could not be performed, not a confirmed defect.

---

## High

_No high-severity issues are open after the Phase 8 migration._

### 1. ~~There is no backend~~ — resolved in Phase 8

- **Was:** every record lived in this browser's `localStorage` under `agrinova.v2.data`.
- **Now:** accounts, harvests, listings, inquiries, bookings, notifications and reports are rows in
  MySQL, reached through `backend/` and `src/services/api.js`. The same data is visible in a
  second browser, and a page refresh keeps you signed in.
- **Verified:** `src/services/*.js` (all async),   `tests/pages.smoke.mjs` (92 renders against a mock
  API), and the backend's Vitest suite.

### 2. ~~Sign-in is simulated~~ — resolved in Phase 8

- **Was:** passwords were plain text in `localStorage` and the session id sat in `sessionStorage`.
- **Now:** bcrypt password hashes, a short-lived access token kept in memory, and a rotating
  refresh token in an httpOnly cookie. Signing out revokes the token on the server.
- **Note:** demo accounts still use the published demo password, and their data is sample data.
- **Verified:** `backend/src/modules/auth/`, `src/services/api.js`, `src/services/authService.js`.

---

## Medium

### 3. Shared listing links do not show that listing's own preview card

- **What:** the listing detail page does not set per-listing Open Graph / Twitter tags (the SEO
  helper is not called there), so social platforms fall back to the site-wide default image and
  title.
- **Effect:** the WhatsApp message and the link are correct, but the preview picture is the generic
  AgriNova card, not the crop photo. Title stays "AgriNova — Grow Smart, Farm Better".
- **Why:** preview tags must be in the HTML the server returns for that URL; this app renders in
  the browser. Needs a server or prerendering.
- **Verified:** `src/pages/marketplace/listingDetail.js` has no metadata call;
  `src/utils/seo.js` only defines public page entries.

### 4. Site address is still a placeholder

- **What:** `SITE_URL = 'https://agrinova.pk'` in `src/utils/seo.js`, and the same domain is used
  in `index.html`, `public/sitemap.xml`, `public/robots.txt` and `public/404.html`.
- **Effect:** canonical links, share messages and the sitemap point at a domain that is not
  deployed until you change it.
- **Fix before publishing:** update those files to the real domain (one constant plus static files).

### 5. Deep links need a rewrite rule on the host

- **What:** pages are real paths now, so the host must return `index.html` for unknown paths.
  `public/_redirects` covers Netlify and Cloudflare Pages. Apache and nginx need their own rule,
  which exists only as a snippet in the README — no `.htaccess` or nginx config file is shipped.
- **Effect:** without the rule, opening `https://site/marketplace/hv_01` directly shows the host's
  404 page (in-app navigation still works).
- **Verified:** `public/_redirects` exists; `public/` contains no `.htaccess`.

### 6. No real-browser or accessibility audit was run for this release

- **What:** verification on 30 November 2026 used the production build, the services tests, a
  jsdom page-render test and a jsdom routing/share check. No Chromium was available.
- **Effect:** layout, video playback, focus order, screen-reader output and real-device behaviour
  are **not visually verified**. The code includes a skip link, labelled icon buttons, focus styles
  and `prefers-reduced-motion` handling, but that is implementation, not proof.
- **Next step:** open the dev server in a browser (and print/screen-reader spot checks) before
  presenting the site.

---

## Low

### 7. Large media folder (25 MB), with two unreferenced video files

- **What:** `public/` is 25 MB: 17 MB of photographs and 7.4 MB of video. The homepage uses
  `hero-dashboard-1600.mp4`; the 1920×1080 master `hero-dashboard.mp4` (3.5 MB) is not referenced
  by any page, and `hero-fields.mp4` (0.38 MB) is only referenced by an unused constant. Both are
  still copied into `dist/`.
- **Effect:** no visual or runtime effect (they are never requested), but the deployment carries
  about 3.9 MB of dead weight.
- **Note:** this was left untouched deliberately — deleting assets was outside the release scope.
- **Verified:** grep of `src/` for each media file; `dist/media/` listing.

### 8. ~~Photo uploads can hit the browser storage quota~~ — resolved in Phase 8

- **Was:** photos were JPEG data URLs inside `localStorage`; a browser profile could run out of space.
- **Now:** the browser resizes to a 1000 px edge and uploads to `POST /uploads/images`; the server
  stores the file under `uploads/` and only the URL is saved with the harvest. The server rejects
  anything over 5 MB and the form caps the number of photos.
- **Verified:** `src/components/photos.js`, `backend/src/modules/uploads/`.

### 9. Service worker cache name is fixed

- **What:** `public/sw.js` keeps its cache name in one constant, now `agrinova-v2`. The activation
  step deletes every cache with an older name, so old hashed bundles are removed.
- **Care needed:** bump `VERSION` on every release that changes the shell or the build, otherwise
  the old cache stays until the browser evicts it.
- **Also:** the worker only registers in a production build (`import.meta.env.PROD`), so the
  offline page does not exist while running `npm run dev`.

### 10. ~~English-only interface~~ — resolved

- **Was:** all interface text, validation messages and documents were English. There was no Urdu
  translation, no language switch and no right-to-left support.
- **Now:** an English / Urdu switch is available in the public header and the app sidebar; Urdu
  text, RTL layout and an Urdu font are supported. Number and currency formatting follow the
  chosen language (`en-PK` / `ur-PK`).
- **Effect:** the primary audience may prefer Urdu; this needs a translation layer, not just
  string replacement.

### 11. Estimates are estimates

- **What:** shared-logistics distances use straight-line (haversine) distance between district
  coordinates, falling back to 120 km when a district is unknown; the calculator uses only the
  numbers typed in and never predicts prices. The crop advisor now runs a trained model, but its
  output is a class probability, not a yield or profit forecast.
- **Effect:** treat every cost, distance and recommendation as an indication only.
- **Verified:** `src/data/locations.js` (`distanceKm`, fallback 120), `src/services/calculatorService.js`,
  `src/services/recommendationService.js` (server-side advisor).

### 12. Missing product integrations

- **What:** no payments, no SMS, no email delivery, no push notifications, no real document or
  business verification, no admin audit trail beyond the in-app activity log.
- **Effect:** the workflows stop at "approved" and "booked"; money and messages happen outside the
  app.

### 13. ~~Version metadata is split between files~~ — resolved

- **Was:** `package.json` / `package-lock.json` said 2.1.0, the CHANGELOG listed 2.2.0 and 2.1.1 as
  unreleased, and the footer said data stays only in the browser.
- **Now:** version is 2.2.0 in `package.json`, `package-lock.json`, `WHAT-CHANGED.txt` and the
  CHANGELOG; the footer note and Terms description describe the server-backed demo.

### 14. Crop advisor needs its own Python service

- **What:** the trained models live behind a FastAPI service in `ml/` (`uvicorn service.main:app`).
  The backend calls it at `ML_SERVICE_URL` with a timeout and falls back to the rule engine when it
  is down, slow or returns 5xx.
- **Effect:** without the ML service the advisor still works, but results are rule-based estimates
  and the page says so. A cold or stopped service adds up to `ML_TIMEOUT_MS` (5 s) to the first run.
- **Also:** four crops (potato, sugarcane, vegetables, wheat) are trained on synthetic rows only,
  so their real-world accuracy is unknown. Rainfall is treated as mm per month; the training data
  does not confirm that unit (the model card now says so too). Confidence cut-offs were chosen on
  the same test rows used to report accuracy. Both facts are shown in the "About this advisor"
  panel.
- **Verified:** `backend/src/integrations/mlClient.js`, `backend/src/modules/recommendations/`,
  `ml/models/metadata.json` (`syntheticCrops`, `data.rainfallUnitVerified: false`).

### 15. ~~No version control history yet~~ — resolved

- **Now:** the project is in a Git repository with pushed commits, so changes can be compared and
  rolled back with `git log` / `git diff`.

### 16. Some text stays English in Urdu mode

- **What:** interface labels, option lists, validation errors, page metadata and notification
  titles are translated. Notification and activity **bodies** are saved in the database as full
  English sentences (for example "Aslam offered PKR 90,000 for Wheat"), so they still show in
  English in Urdu mode. District names in dropdowns are also English.
- **Why:** saved sentences mix text and values. Translating them needs the backend to store a
  message key plus values; that is a schema change, not a text change.
- **Verified:** `backend/src/modules/*/service.js` notification `message:` fields, `src/data/locations.js`.

---

## Verification performed on release day

| Check | Command | Result |
|---|---|---|
| Production build | `npm run build` | **Passed** |
| Services logic tests | `npm run test:logic` | **45 passed, 0 failed** |
| Page render tests (jsdom) | `npm run test:pages` | **92 pages checked, 0 failed** (includes an advisor form submit) |
| Backend suite | `cd backend && npm test` | **13 passed, 64 skipped** in the review environment (no MySQL there); the database-backed files run where MySQL is available |
| Advisor ML tests | `cd backend && npx vitest run tests/recommendations.ml.test.js` | **9 passed, 0 failed** (stub ML server, no database needed) |
| Live API checks (Phase 8) | `npm run test:api` | **35 passed, 0 failed** while the API and MySQL were running |
| Asset references | script scanning `src/` for `/images/`, `/media/`, `/fonts/` paths | **0 real missing files** (two apparent hits were a doc-comment example and a template string) |
| Routing and sharing | jsdom check of in-app navigation, canonical URL, legacy `#/` migration, deep render, unknown path | **Passed** |
| Browser visual review | — | **Not performed** (no browser available) |

### 17. Login lockout and refresh-rotation trade-offs

- **Lockout:** five wrong passwords lock an account for 15 minutes. The lock message is generic and
  is only shown after a correct password, so it does not reveal whether an email exists. Someone
  who knows an email can still lock that account for 15 minutes; the per-IP login limit is the
  second layer of defence.
- **Refresh tokens:** two tabs refreshing at the same moment with the same cookie can look like
  token theft; the second request is rejected and the session family is revoked. This is the safe
  choice for stolen tokens, and it matches the backend tests, but a slow or duplicated tab may ask
  the user to sign in again.

### 18. Verification limits (24 December 2026)

- Not run here: the database-backed backend suite (no MySQL server was available; 64 tests were
  skipped), the ML pytest suite (no Python environment), and a real-browser click-through.
- Run them before release: `cd backend && npm test` with MySQL and `TEST_DATABASE_URL` set, and
  `python -m pytest` in `ml/` with the requirements installed.
