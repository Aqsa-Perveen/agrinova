# AgriNova — Known Issues and Limitations

Release checked: **2.1.0**, 30 November 2026.

Every item below was checked in the source on release day; nothing here is copied from an old
document without verification. Items are grouped by severity:

- **High** — could lose data or mislead a real user.
- **Medium** — visible gap that a user or reviewer will notice.
- **Low** — cosmetic, operational or maintenance concern.
- **Not verified** — a check that could not be performed, not a confirmed defect.

---

## High

### 1. There is no backend, so all data is local to one browser

- **What:** every record (users, harvests, listings, bookings, inquiries, notifications) is stored
  in this browser's `localStorage` under the key `agrinova.v2.data`.
- **Effect:** clearing site data, using private mode, switching browser, switching device or
  reinstalling wipes everything. Two people cannot see each other's data.
- **Why it is like this:** the project is a front-end demonstration; the services layer
  (`src/services/`) is written so it can be swapped for a REST client later.
- **Verified:** `src/services/db.js` (single storage key, seeded on first load).

### 2. Sign-in is simulated and demo passwords are stored in the browser

- **What:** passwords are compared as plain text against the user record in `localStorage`; the
  demo password `demo123` is a constant in `src/config/constants.js`; the session id is kept in
  `sessionStorage`.
- **Effect:** anyone with access to the browser can read or bypass the credentials. **Never enter a
  real password, and do not reuse real personal data in this demo.**
- **Verified:** `src/services/authService.js`, `src/config/constants.js`.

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

### 8. Photo uploads can hit the browser storage quota

- **What:** uploads are resized to a maximum edge of 1000 px and stored as JPEG data URLs inside
  `localStorage`; the source file limit is 12 MB and the number of photos is capped.
- **Effect:** with many photos a browser profile can run out of space. The app catches this and
  shows "This browser is out of storage space. Remove a photo or two and try again." and rolls back
  to the last saved copy.
- **Verified:** `src/components/photos.js`, `src/services/db.js`.

### 9. Service worker cache name is fixed

- **What:** `public/sw.js` uses the fixed cache name `agrinova-v1`. Navigations are network-first
  and static files are stale-while-revalidate, so new builds do update, but the shell copy is only
  replaced after a successful navigation.
- **Effect:** on a flaky connection a user can briefly see the previous shell. No data is affected.
- **Also:** the worker only registers in a production build (`import.meta.env.PROD`), so the
  offline page does not exist while running `npm run dev`.

### 10. English-only interface

- **What:** all interface text, validation messages and documents are English. There is no Urdu
  translation, no language switch and no right-to-left support. Number and currency formatting are
  English/Pakistani (`en-PK`, PKR, kg, maund).
- **Effect:** the primary audience may prefer Urdu; this needs a translation layer, not just
  string replacement.

### 11. Estimates are estimates

- **What:** shared-logistics distances use straight-line (haversine) distance between district
  coordinates, falling back to 120 km when a district is unknown; the calculator uses only the
  numbers typed in and never predicts prices; the crop advisor compares inputs with fixed reference
  ranges and is not a trained model.
- **Effect:** treat every cost, distance and recommendation as an indication only.
- **Verified:** `src/data/locations.js` (`distanceKm`, fallback 120), `src/services/calculatorService.js`,
  `src/services/recommendationService.js`.

### 12. Missing product integrations

- **What:** no payments, no SMS, no email delivery, no push notifications, no real document or
  business verification, no admin audit trail beyond the in-app activity log.
- **Effect:** the workflows stop at "approved" and "booked"; money and messages happen outside the
  app.

### 13. Version metadata is split between files

- **What:** the app version is in `package.json` / `package-lock.json`; the interface still says
  "Stage 2 demo" in the footer and on the sign-in page, and the meta description of the Terms page
  says "Stage 2 demo".
- **Effect:** only wording. No functional impact; the footer text was intentionally left alone so
  the design and content stay unchanged in this release.

### 14. No version control history yet

- **What:** the project folder has no Git repository of its own and therefore no commit history.
  A baseline commit is prepared (`.gitignore` reviewed and extended) but **not made**, because the
  owner asked to confirm before any commit.
- **Effect:** edits cannot yet be compared or rolled back through Git. Once the baseline commit and
  future commits exist, `git log` becomes the authoritative project history.

---

## Verification performed on release day

| Check | Command | Result |
|---|---|---|
| Production build | `npm run build` | **Passed** |
| Services logic tests | `npm run test:logic` | **109 passed, 0 failed** |
| Page render tests (jsdom) | `npm run test:pages` | **91 pages checked, 0 failed** |
| Asset references | script scanning `src/` for `/images/`, `/media/`, `/fonts/` paths | **0 real missing files** (two apparent hits were a doc-comment example and a template string) |
| Routing and sharing | jsdom check of in-app navigation, canonical URL, legacy `#/` migration, deep render, unknown path | **Passed** |
| Browser visual review | — | **Not performed** (no browser available) |
