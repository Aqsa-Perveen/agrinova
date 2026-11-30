# Stage 2 redesign notes

## Scope actually delivered

Every screen in the app was rebuilt, not just the homepage: five role dashboards, the marketplace
and listing detail, and all internal pages (harvests, inquiries, storage, transport, bookings,
shared logistics, calculator, crop advisor, buyer pages, nine admin pages, profile, notifications,
settings) plus login and registration.

## Design system

- Brand tokens exactly as specified: `#123D2A` forest, `#218C45` agriculture green, `#65B741` fresh
  green, `#65D927` lime, `#F4C542` golden yellow, `#FAF8F0` cream, white.
- Type: Fraunces for display headings, Plus Jakarta Sans for UI and numbers.
- Reusable CSS classes: `.card`, `.btn` variants, `.badge`, `.field/.input`, `.tabs`, `.page-hero`,
  `.market-card`, `.photo-tile`, `.modal-*`, `.toast`, `.stat`, `.table`, `.reveal`.
- Every page opens with a photographic hero band (`.page-hero`) whose photograph matches the page
  purpose: fields for crop advice, warehouses for storage, trucks for transport, produce for the
  marketplace, the control room for admin.

## Navigation

- Sidebar (desktop) with role-specific groups, active state, notification count and sign-out.
- Sticky top bar with breadcrumbs (Home / Role / Page), Home button, marketplace shortcut,
  notification bell with unread badge and a profile dropdown (dashboard, profile, settings,
  notifications, home, sign out).
- Mobile: off-canvas drawer plus a five-item bottom bar. The logo and Home link appear in every
  layout, so the homepage is always one click away.
- Menus come from `src/auth/permissions.js`; unauthorised links are never rendered, and route
  guards redirect guests to sign-in and wrong roles to their own dashboard.

## Motion

Scroll reveal via IntersectionObserver, count-up statistics, card hover lift, image zoom, modal
scale-in, toast slide-in and dropdown pop. All of it is disabled under
`prefers-reduced-motion: reduce`.

## Functionality preserved and improved

- Registration/login for four public roles, simulated session, one-click demo accounts.
- Harvest CRUD, publish/unpublish, mark sold, delete, with validation.
- Buyer inquiry workflow: send, validate quantity, accept/decline with reply, reservation on
  acceptance, phone revealed only after acceptance, withdraw for buyers.
- Booking workflow: capacity check, date validation, cost estimate, provider accept (reserves
  storage capacity), reject with reason, complete (releases capacity), farmer cancel (restores it).
- Two-level admin approval, listing revocation, harvest take-down, user suspension, reports.
- Notifications with unread counts, mark read/all read, clear.
- Shared logistics grouping with per-farmer cost split and opt-in share booking.
- Crop advisor and sell-or-store calculator (unchanged rule logic, new presentation).
- Admin analytics: users by role, booking pipeline, booking kind split, health summary.

## Photography and video

- Every screen with a photo header now has its own photograph: 27 distinct page images
  (`public/images/page-*-banner-*`), each exported at 480 / 800 / 1280 px in AVIF and WebP.
  The homepage hero (the dashboard poster frame), the role cards, the nine crop photos and the
  provider registration banners keep their own images, so no two screens lead with the same picture.
- Five background clips, all muted, looping and silent: `hero-dashboard.mp4` on the homepage
  (12-second cinematic golden-hour field with the six-role glass dashboard, 1600×900 / 1.8 MB on
  the site plus the 1920×1080 master), `hero-auth.mp4` on the sign-in and registration panels
  (the same loop, cropped to the field half at 1000×1082 / 1.1 MB so a tall panel never shows the
  dashboard deck — re-cut with `ffmpeg -i hero-dashboard.mp4 -vf "crop=998:1080:0:0,..."` if the
  hero loop is ever replaced), `market-loop.mp4` (marketplace header) and `harvest-loop.mp4`
  (farmer dashboard).
- The homepage clip is generated rather than filmed: `_tools/hero-video/stage.html` composes the
  field, the six panels and their motion, and `_tools/hero-video/render.mjs` seeks every CSS
  animation to an exact 1/30 s step, captures 360 frames and encodes the loop, so the last frame
  returns to the first with no cut. `_tools/hero-video/check.mjs` verifies playback, the pause
  control and the phone fallback.
- All clips follow the same rules: never on phones or when the header is narrow, never with
  `prefers-reduced-motion`, never with Data Saver or 2G, loaded only after the page has settled,
  a visible pause button, poster only requested once the clip is used, and the still photograph
  always underneath. The sign-in and registration panels use the same shared component.

## Verification

- `npm run test:logic`: **109 passed, 0 failed** (auth, approvals, harvests, marketplace filtering,
  inquiries, bookings and capacity, shared logistics, calculator, advisor, admin, persistence).
- `npm run build`: **passes**, 69 modules, each page emitted as its own chunk.
- Browser smoke test on the dev server: homepage, sign-in, farmer dashboard and marketplace were
  loaded and checked for console errors (see the final report for the exact result).

## Deliberate omissions

No new dependencies beyond Chart.js, no backend, no payment/SMS integration, no invented test
framework. The previous `lucide` package was removed in favour of inline SVG icons.
