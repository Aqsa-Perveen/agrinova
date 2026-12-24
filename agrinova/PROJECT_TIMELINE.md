# AgriNova Project Timeline

Chronological history of the AgriNova project, built from the evidence that actually exists in the
project folder. Each event is marked with its confidence:

- **Confirmed** — supported by a release archive, a file timestamp, a diff or a passing test that
  can be reproduced.
- **Approximate** — the order is known but the exact date is not recorded.
- **Unverified** — mentioned in the project's documentation, but no artefact or date survives.

Times are the timestamps stored inside the release archives. The archives do not record which
timezone those timestamps were written in, so dates (not times) are the reliable part.

---

## Summary

| When | What | Confidence |
|---|---|---|
| Before 28 Nov 2026 | Initial AgriNova front end: roles, workflows, hash routing, first design | Unverified date |
| 28 Nov 2026 (from 04:22) | Stage 2 rebuild begins: data, services layer, design system | Confirmed |
| 29 Nov 2026 (from 12:53) | Stage 2 pages, photography set, PWA files, SEO, marketplace redesign | Confirmed |
| 29 Nov 2026 (16:42–16:51) | Page banner photographs, homepage hero video, first Stage 2 archive | Confirmed |
| 29 Nov 2026 (18:20–18:24) | Sign-in / registration video panels, second archive | Confirmed |
| 30 Nov 2026 | Real URLs, About/Privacy/Terms, WhatsApp sharing, release 2.1.0 and this documentation | Confirmed |
| Dec 2026 | Backend (Express/Prisma/MySQL), Phase 9 crop advisor ML, Urdu interface, audit fixes; release 2.2.0 | Confirmed |

---

## Before 28 November 2026 — Initial build

**Confidence: Unverified date.**

The first working version of AgriNova: one Vite + vanilla JavaScript front end with five roles
(farmer, buyer, storage provider, transport provider, administrator), the harvest, marketplace,
inquiry, booking and two-level approval workflows, a rule-based crop advisor, a sell-or-store
calculator, and a first visual design.

No archive, commit, dated document or file from this phase survives, so neither the dates nor the
exact feature list can be confirmed. The description above comes from what the later redesign notes
state about the previous version (same routes, roles and workflows; hash-based routing; the
`lucide` icon package).

---

## 28 November 2026 — Stage 2 rebuild starts

**Confidence: Confirmed** (file timestamps inside `AgriNova-Stage2-Redesign.zip`).

- `package.json` rewritten for the Stage 2 project (04:22–05:01).
- Seed data (`src/data/seed.js`, 26 KB) and the locations helper written (04:26–04:27).
- The services layer created: `db.js`, `authService.js`, `userService.js`,
  `notificationService.js`, `harvestService.js`, `marketplaceService.js`, `bookingService.js`,
  `providerService.js`, `adminService.js`, `logisticsService.js`, `calculatorService.js`,
  `recommendationService.js` (04:25–09:42).
- The shared component set: forms, table, modal, toast, charts, ui, photos (04:32–13:18).
- The new design system written into `src/styles/main.css` (41 KB by the end of the phase).
- The first agricultural photographs added to `public/images/`.

Later the same day the design was extended and verified: services work at 08:14–09:42, photo
helpers at 09:39–09:40.

---

## 29 November 2026 — Stage 2 pages, assets, app shell

**Confidence: Confirmed** (archive timestamps).

- 12:53–13:24: routing (`src/router/`), page rebuild, `index.html`, SEO helper, favicon and icon
  set, 404 page.
- 13:07–13:16: per-page metadata (`src/utils/seo.js`) and the inline SVG icon set
  (`src/utils/icons.js`), which replaced the `lucide` dependency.
- 13:09–13:10: web manifest and service worker (offline page, offline.html).
- 13:22–13:30: the media folder with the first two background clips (`hero-fields.mp4`) and their
  posters; photographs exported as responsive AVIF and WebP at several widths.
- 16:04–16:06: shared UI and component updates; provider and admin pages.
- 16:15: `market-loop.mp4` and `harvest-loop.mp4` added for section headers.
- 16:42: 27 distinct page banner photographs added (`page-*-banner-480/800/1280` in AVIF and WebP),
  so no two screens lead with the same picture.
- 16:48–16:49: the homepage hero loop `hero-dashboard.mp4` (1920×1080 master and a 1600×900 site
  version) and `hero-dashboard-poster.jpg`; `main.css` and `constants.js` updated to use them.
- 16:51: `AgriNova-Stage2-Redesign.zip` archived — **the first release archive that survives.**

---

## 29 November 2026, evening — sign-in and registration video panels

**Confidence: Confirmed** (archive diff).

- 18:20–18:22: `constants.js` and `main.css` updated for the cropped auth clip; the shared
  background-video component (`src/components/bgVideo.js`) and the sign-in / registration /
  landing pages updated.
- 18:21: `public/media/hero-auth.mp4` created — the hero loop cropped to the field half
  (1000×1082) so a tall panel never shows the dashboard deck.
- 18:24: `AgriNova-Stage2-HeroVideo-Auth-2026-11-29.zip` archived. Compared with the previous
  archive it adds exactly one file, `hero-auth.mp4`; no file is removed.

At this point the hero video, the auth panels, the PWA shell, the photography set and the full
marketplace/dashboard/admin build were all present.

---

## 30 November 2026 — Real URLs, legal pages, sharing, release 2.1.0

**Confidence: Confirmed** (current source, diff against the 29 November archive, and the checks run
on this day).

1. **Routing.** The hash router was replaced with a History API router: real paths,
   `pushState`/`popstate`, delegated link handling that keeps modifier-clicks and new tabs working,
   and migration of old `#/...` links to real paths on load.
2. **Links.** Every internal `#/...` link was converted to a real path (52 files differ from the
   29 November archive; the differences are link and route related, plus the additions below).
3. **New pages.** About, Privacy and Terms of use were written, routed, linked from the navigation
   and footer, added to the sitemap and given their own SEO entries.
4. **Sharing.** Every listing detail page got a WhatsApp share button with a prefilled message.
5. **Deployment.** `public/_redirects` added for Netlify and Cloudflare Pages; a README section
   added with the Apache and nginx equivalents.
6. **Build.** `vite.config.js` base changed to `/` so deep links load their assets.
7. **Version.** `package.json` and `package-lock.json` moved from `2.0.0-stage2` to `2.1.0`.
8. **Documentation.** This timeline, the changelog, the AI change log, the known-issues list and
   the plain-English release note were written; README updated.
9. **Verification.** Production build passed; 109 services tests passed; 91 page renders passed;
   asset references checked; routing and sharing checked with jsdom.

---

## What is still missing from this timeline

- **Exact dates for the initial build.** No evidence survives, so no date is claimed.
- **Screenshots or recordings of the Stage 2 review.** The redesign notes describe a browser smoke
  test, but no capture is stored in the project.
- **Run logs of the earlier test runs.** Only their results, as written down at the time, are
  available.
- **Git history.** The project has no commit history of its own yet; the first baseline commit is
  prepared but not made (it needs the owner's confirmation). From that commit onward, `git log`
  becomes the authoritative timeline.
