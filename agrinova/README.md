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

> **Demo only.** There is no backend and no database. Data lives in this browser's `localStorage`
> and sign-in is simulated. Never enter a real password. The crop advisor is a rule-based
> demonstration, not a trained machine-learning model.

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

## Technology stack (unchanged)

HTML5, CSS3, vanilla JavaScript ES modules, Tailwind CSS 4 (official Vite plugin), Vite 7,
Chart.js 4, localStorage. No React, Vue, Angular or backend.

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
  tests/logic.test.mjs   services-layer tests (Node, no browser)
  src/
    main.js              entry point + global click delegation
    styles/main.css      the whole design system
    config/constants.js  roles, crops, units, options, photo map
    data/                seed.js, locations.js (provinces + districts)
    services/            db.js + one file per feature (the "backend for now")
    auth/permissions.js  role menus and access rules
    router/              history router + every route
    layouts/             public shell, signed-in shell, logo lockup
    components/          ui, forms, table, modal, toast, charts
    pages/               public, marketplace, farmer, buyer, provider, admin, shared
    utils/               format, dom, validators, icons
```

Pages never touch `localStorage`; they call functions in `src/services/`. Stage 3 replaces only
that folder with a REST API client.

---

## Installation (Windows 11)

1. Install Node.js LTS from <https://nodejs.org> (includes npm).
2. Extract the ZIP, open **PowerShell** in the `agrinova` folder.
3. `npm install`
4. `npm run dev` — open the address it prints (usually <http://localhost:5173>).

Other commands:

```
npm run build       # production build in dist/
npm run preview     # preview the production build
npm run test:logic  # services-layer tests
```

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

## Demo accounts

Password for every account: **`demo123`**. The sign-in page also has one-click demo buttons.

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

Use **Reset demo data** (sidebar or settings) to restore the original sample data.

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

## Stage 2 limitations

- Authentication is a simulation; passwords are plain text in localStorage.
- Data is per browser. Clearing site data erases it.
- The crop advisor compares inputs with reference ranges — it is not a trained model.
- Shared logistics uses straight-line district distances and provider price lists; costs are
  estimates, not quotes.
- The sell-or-store calculator never predicts prices; it only uses the numbers you type.
- Payments, SMS/email delivery and real document verification are not implemented (no backend).
