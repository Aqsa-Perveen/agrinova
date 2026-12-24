# AgriNova — v2.1.0

**AI-Powered Smart Agriculture and Farm-to-Market Management Platform**
*Grow Smarter. Harvest Better.*

**Version 2.1.0 — released 30 November 2026.** Current master release. Full history, dates and
verified/unverified notes are in [`CHANGELOG.md`](CHANGELOG.md).

AgriNova connects Pakistani farmers, buyers, storage providers and transport providers in one
platform: crop guidance before sowing, harvest records after reaping, a live marketplace, and
storage and transport booking with a two-level approval process.

This repository is the **Stage 2 UI/UX redesign**: the complete front end, rebuilt page by page on
the same Vite + vanilla JavaScript architecture, with all routes, roles and workflows preserved.

> **Now on a real backend.** Accounts, harvests, listings, inquiries and bookings are stored in
> MySQL behind the Express API in `backend/`. Sign-in is real (bcrypt hashes, access token in
> memory, refresh token in an httpOnly cookie) and survives a page refresh. The crop advisor runs
> the trained model in `ml/` through the backend; if that service is down, the same endpoint falls
> back to a rule-based estimate and says so in the response.

---

## Project documentation

| File | What it contains |
|---|---|
| `CHANGELOG.md` | Every release and phase, with verified dates and a versioning policy |
| `AI_CHANGE_LOG.md` | What AI assistants changed, when, and how it was tested |
| `PROJECT_TIMELINE.md` | Dated project history, separating confirmed from unverified events |
| `KNOWN_ISSUES.md` | Current limitations and open issues, with how each was verified |
| `WHAT-CHANGED.txt` | Plain-English release summary and run instructions |
| `REDESIGN_NOTES.md` | Design decisions and scope of the Stage 2 redesign |

---

## What Stage 2 changed

| Area | What changed |
|---|---|
| Design system | One premium agricultural design system: forest green / agriculture green / lime / gold / cream tokens, Fraunces display type, Plus Jakarta Sans body, soft-shadow cards, glass surfaces, status badges, motion with reduced-motion support |
| Photography | 16 bundled agricultural photographs: farmer and fields, grain warehouse, cargo truck, wholesale market, control room, and eight crop images (wheat, rice, maize, cotton, sugarcane, vegetables, fruit, potatoes, citrus) |
| Navigation | Consistent shell on every internal page: clickable logo, Home link, role menu, breadcrumbs, notifications, profile dropdown, sign-out, mobile drawer **and** bottom bar |
| Farmer dashboard | Photographic welcome banner, farm profile summary, crop-advisor card, harvest, inquiry and booking statistics, harvest-volume and booking charts, marketplace activity, notifications and activity feed |
| Storage dashboard | Warehouse banner, two-level approval banner, free capacity, live/pending listings, capacity-utilisation bars, request inbox with inline accept/reject, booking charts |
| Transport dashboard | Truck banner, fleet capacity, active and pending trips, completed deliveries, earnings, request inbox with inline accept/reject/complete |
| Buyer dashboard | Market banner, live marketplace picks, inquiry tracking, crops sourced, notifications and activity |
| Admin dashboard | Control-centre banner, user counts by role, approval queues for both levels, booking pipeline charts, reports, platform health, quick links |
| Marketplace | Real crop photography per category, instant search, crop / province / category / price filters, five sort orders, product cards, complete detail page with farmer verification and inquiry form |
| Internal pages | Harvest management, buyer inquiries, find storage/transport with server-side-safe validation and live cost estimates, bookings, shared logistics, calculator, crop advisor, profile, settings, notifications, and all nine admin pages |
| Interactivity | Working forms with inline validation, modals, toasts, empty states, loading skeletons, status changes, capacity accounting, unread badges, chart rendering, photo hover, count-up statistics and scroll reveal |

---

## Technology stack

Frontend: HTML5, CSS3, vanilla JavaScript ES modules, Tailwind CSS 4 (official Vite plugin),
Vite 7, Chart.js 4. No React, Vue or Angular.

Backend (`backend/`): Node.js, Express 5, Prisma + MySQL 8.4, Zod, Vitest + Supertest. The
frontend talks to it through `src/services/api.js` and one service file per feature.

ML (`ml/`): Python 3.12 or newer (the bundled models were built with 3.14.7), FastAPI, scikit-learn, pandas, joblib. It serves the two saved models on
`127.0.0.1:8000`; only the backend calls it, never the browser.

Icons are inline SVGs in `src/utils/icons.js` (the previous `lucide` dependency was dropped so no
icon can silently fail to render).

---

## Folder structure

```
agrinova/
  index.html
  vite.config.js
  package.json
  public/
    agrinova-emblem.svg  favicon.svg
    images/              16 photographs used across the app
  tests/logic.test.mjs   pure-function tests (Node, no browser)
  tests/pages.smoke.mjs  renders every page against tests/mockApi.mjs
  backend/               Express + Prisma API, its own tests and openapi.yaml
  src/
    main.js              entry point + global click delegation
    styles/main.css      the whole design system
    config/constants.js  roles, crops, units, options, photo map
    data/                seed.js, locations.js (provinces + districts)
    services/            api.js (fetch wrapper) + one file per feature
    auth/permissions.js  role menus and access rules
    router/              history router + every route
    layouts/             public shell, signed-in shell, logo lockup
    components/          ui, forms, table, modal, toast, charts
    pages/               public, marketplace, farmer, buyer, provider, admin, shared
    utils/               format, dom, validators, icons
```

Pages never call `fetch`; they call functions in `src/services/`. Each service keeps the same
function names the pages already use, but now returns a promise backed by the REST API.

---

## Running it (Windows 11)

You need **three terminals** for the full app: MySQL, the API and the website. A fourth runs the
ML service; it is optional — without it the advisor still works and clearly says it is using a
rule-based estimate. The Vite dev server proxies `/api` and `/uploads` to the backend on port
4000, so the browser stays same-origin (the refresh cookie works and there is no CORS setup).

```powershell
# Terminal 1 — backend (needs MySQL running and backend/.env filled in)
cd backend
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev            # http://localhost:4000

# Terminal 2 — ML service (optional; first time only: python -m venv .venv)
cd ml
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn service.main:app --host 127.0.0.1 --port 8000   # http://127.0.0.1:8000/docs

# Terminal 3 — frontend
cd agrinova
npm install
npm run dev            # http://localhost:5173
```

`scripts/start-dev.ps1` opens the ML, backend and frontend windows for you. MySQL still has to be
running first.

Other commands:

```
npm run build       # production build in dist/
npm run preview     # preview the production build
npm run test:logic  # 45 pure-function checks
npm run test:pages  # renders 92 pages (and submits the advisor) against the mock API
npm run test:api    # 35 checks against the running backend (needs MySQL + npm run dev)

cd backend
npm test            # Vitest: health, auth, harvests, bookings, services, reports, ML advisor
```

### Environment variables (`backend/.env`)

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | MySQL connection for development (`mysql://user:pass@host:port/agrinova_dev`) |
| `TEST_DATABASE_URL` | Separate database for `npm test`; tests never touch development data |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Two random strings of 32+ characters |
| `CORS_ORIGIN` | Frontend origin allowed to call the API, e.g. `http://localhost:5173` |
| `COOKIE_SECURE` | `true` in production (HTTPS cookies), `false` locally |
| `UPLOAD_DIR` | Folder for uploaded harvest photos |
| `ML_SERVICE_URL` | Where the ML service listens; default `http://127.0.0.1:8000` |
| `ML_TIMEOUT_MS` | How long the advisor waits for ML before falling back; default `5000` |
| `PORT` | API port, default `4000` |
| `LOG_LEVEL` | `fatal` … `trace`; use `info` normally |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First admin account created by `npm run db:seed` |
| `DEMO_PASSWORD` | Password for the five demo accounts in development |

`GET /api/v1/health` reports `db` and `ml` separately. The ML service being down does **not** make
the API unhealthy: the advisor falls back instead.

---

## Deploying with real URLs

Pages live at normal paths — `/marketplace`, `/about`, `/privacy`, `/terms` — not behind a `#`.
That means the host has to answer every unknown path with the app shell (`index.html`), which
then renders the right page. Without that rule a deep link like `/marketplace/hv_01` shows the
host's 404 page.

`public/_redirects` already does this on **Netlify** and **Cloudflare Pages** (it is copied into
`dist/`). On other hosts:

**Apache** — add a `.htaccess` next to `index.html`:

```
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]
```

**nginx**:

```
location / { try_files $uri $uri/ /index.html; }
```

Old `#/marketplace` links still work: the router turns them into real paths on load.

---

## Deploying the frontend and backend

The frontend is a static build; the API is a separate Node app. They can live on different hosts.

1. **Backend host** (Render, Railway, VPS, …): in `backend/`, run `npm ci --omit=dev`, set
   `NODE_ENV=production`, `DATABASE_URL`, both `JWT_*_SECRET` values, `CORS_ORIGIN` (the exact
   frontend origin, for example `https://agrinova.netlify.app`), `COOKIE_SECURE=true` and
   `UPLOAD_DIR`. Run `npx prisma migrate deploy`, then `npm start`. Keep `UPLOAD_DIR` on a
   persistent disk, because uploaded photos live there.
2. **Cross-origin cookies.** In production the refresh cookie is sent with `SameSite=None; Secure`,
   so both hosts must use HTTPS. The required `X-Requested-With: agrinova` header protects refresh
   calls from CSRF. `helmet` is set to allow `/uploads` images to load from another origin.
3. **Frontend build.** Build with the API address:
   `VITE_API_BASE=https://api.example.com/api/v1 npm run build` (PowerShell:
   `$env:VITE_API_BASE="https://api.example.com/api/v1"; npm run build`).
   If `VITE_API_BASE` is not set, the app calls `/api/v1` on its own host.
4. **Netlify / Cloudflare Pages.** `public/_redirects` sends unknown paths to `index.html`. Never let
   that rule answer `/api/*` or `/uploads/*` calls: either set `VITE_API_BASE` to the backend
   address, or uncomment the two proxy lines at the bottom of `public/_redirects` and put your
   backend host there. The same choice applies to the nginx and Apache rules below.
5. **ML service (optional).** Deploy `ml/` if you want the trained advisor; otherwise the backend
   falls back to the rule engine.
6. **Domain.** `agrinova.pk` in `index.html`, `public/sitemap.xml` and `src/utils/seo.js` is a
   placeholder. Replace it in all three places, or set `SITE_URL` in `src/utils/seo.js`, before
   going live.

---

## Demo accounts

Password for every account: **`DemoTest@2026`**. The sign-in page also has one-click demo buttons.

The backend seed reads this password from `DEMO_PASSWORD` in `backend/.env`. Set
`DEMO_PASSWORD="DemoTest@2026"` before `npm run db:seed`, or the demo buttons will fail. If you
change the password, change `DEMO_PASSWORD` in `src/config/constants.js` too and rebuild.

| Role | Email |
|---|---|
| Farmer — Muhammad Aslam, Sahiwal | `farmer@agrinova.demo` |
| Buyer — Zubair Ahmed, Lahore Fresh Mart | `buyer@agrinova.demo` |
| Storage provider — Punjab Cold Chain | `storage@agrinova.demo` |
| Transport provider — Rehmat Goods Transport | `transport@agrinova.demo` |
| Administrator | `admin@agrinova.demo` |

Pending provider registrations for testing admin approvals: `ihsan.ullah@agrinova.demo`
(storage) and `asif.memon@agrinova.demo` (transport). A listing is also waiting for level-2
approval (`Sahiwal Open Shed`).

The sample data comes from the backend seed. To load it again, run `npm run db:seed` in the `backend` folder (see Backend setup above). The seed does not create duplicates.

---

## Routes

Public: `/`, `/login`, `/register`, `/register/:role`, `/marketplace`, `/marketplace/:id`

Farmer: `/farmer/dashboard`, `/profile`, `/crop-recommendation`, `/harvests`, `/inquiries`,
`/storage`, `/transport`, `/bookings`, `/shared-logistics`, `/calculator`

Buyer: `/buyer/dashboard`, `/inquiries`, `/profile`

Storage: `/storage/dashboard`, `/services`, `/bookings`, `/profile`
Transport: `/transport/dashboard`, `/services`, `/bookings`, `/profile`

Admin: `/admin/dashboard`, `/users`, `/registrations`, `/listings`, `/harvests`, `/bookings`,
`/logistics`, `/reports`, `/activity`

Shared: `/notifications`, `/settings`

---

## Two-level approval (preserved)

1. **Provider registration** — a new storage or transport business starts `pending`. Until an
   administrator approves it, the provider cannot create listings.
2. **Service listing** — every new or edited listing is `pending` and private. It becomes public
   only when the listing *and* the provider are both approved.

Suspending an account hides its harvests from the marketplace and blocks sign-in.

---

## Photography

All 16 photographs in `public/images/` are bundled locally (no external requests, no runtime
network dependency). They were produced for this redesign; the vegetables, fruit, potato, citrus
and sugarcane images are framed crops of the market and field photographs.

---

## Current limitations

- Accounts and data are real, but there are no payments: the platform does not move money.
- The crop advisor compares inputs with reference ranges — it is not a trained model yet.
- Shared logistics uses straight-line district distances and provider price lists; costs are
  estimates, not quotes.
- The sell-or-store calculator never predicts prices; it only uses the numbers you type.
- SMS/email delivery and real document verification are not implemented. Notifications are in-app.
- The old localStorage release is preserved at git tag `semester-v2.1.0` for comparison.
