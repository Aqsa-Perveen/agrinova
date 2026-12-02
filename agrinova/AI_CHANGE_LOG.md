# AI-Assisted Development Log

AgriNova has been built with the help of AI coding assistants. This log records what each
assistant was asked to do, what it changed, and how the result was checked.

Only entries that can be supported by something in the project — files, timestamps, release
archives, diffs, tests or the project's own notes — are listed here. Where the tool's name was not
recorded anywhere, it is written as **"AI assistant (name not recorded)"** rather than guessed.

| # | Date | AI tool | Evidence for the date |
|---|---|---|---|
| 1 | 30 November 2026 | Freebuff (coding agent) | Source file modification times, the diff against the 29 November archive, and the checks run on release day |
| 2 | 29 November 2026 | AI assistant (name not recorded) | `AgriNova-Stage2-HeroVideo-Auth-2026-11-29.zip` (built 18:24) and the media/design file timestamps inside it |
| 3 | 28–29 November 2026 | AI assistant (name not recorded) | `AgriNova-Stage2-Redesign.zip`, whose file timestamps run from 28 Nov 04:22 to 29 Nov 16:51 |
| 4 | Before 28 November 2026 | AI assistant (name not recorded) | Only indirect: the later documentation describes the earlier build. No archive, commit or date exists |
| 5 | 30 November 2026 (same day, after the release) | Freebuff (coding agent) | Same source tree and browser measurement described in Entry 5 below |
| 6 | 2 December 2026 | Freebuff (coding agent) | Diff of `src/styles/main.css` and the three public page modules, plus the build and test runs recorded in Entry 6 |
| 7 | 2 December 2026 | Freebuff (coding agent) | Deleted files under `public/media/` and the `src/config/constants.js` / `public/sw.js` diff recorded in Entry 7 |

---

## Entry 6 — Public policy pages readable on the light background

- **Tool:** Freebuff (AI coding agent, working directly in the project folder).
- **Date:** 2 December 2026.
- **Requested by the project owner:** the About page colours are too light and hard to read; fix the
  colour theme without changing any functionality.
- **Cause (verifiable in the diff):** in `src/styles/main.css`, the shared `.display` class set
  `color: #fff` and `.lead` set `color: #D9E8DE`. Both were tuned for the dark hero, but About,
  Privacy and Terms print the same classes on the pale page background, so the heading and intro
  were nearly invisible.
- **Files modified:** `src/styles/main.css` (the white palette moved behind `.hero-home` /
  `.page-hero` selectors; the default is now the ink colour and a dark green-grey), and one inline
  `eyebrow` style each in `src/pages/public/about.js`, `privacy.js` and `terms.js`, matching the
  green-on-pale pill already used on the homepage sections.
- **Testing performed:** `npm run build`, `npm run test:logic` (109 passed) and `npm run test:pages`
  (91 renders) after the change.
- **Not changed:** page structure, copy, routes, navigation or any JavaScript behaviour.

---

## Entry 7 — Unused video files and their stale references removed

- **Tool:** Freebuff (AI coding agent, working directly in the project folder).
- **Date:** 2 December 2026.
- **Requested by the project owner:** check whether every video in the media folder is connected to
  a page; if one is not connected, connect it to the right place, otherwise remove it.
- **What the check found:** four clips were in use — `hero-dashboard-1600.mp4` (homepage hero),
  `hero-auth.mp4` (sign-in and registration panels), `market-loop.mp4` (marketplace header) and
  `harvest-loop.mp4` (farmer dashboard header). Two were not referenced anywhere:
  `hero-fields.mp4`, whose only reference was the unused `PHOTOS.video` entry, and
  `hero-dashboard.mp4`, superseded by the 1600px version. Their poster images
  (`hero-poster.jpg`, `hero-poster.webp`, `hero-dashboard-poster.jpg`) were also unreferenced.
- **Files modified:** deleted the five unused files under `public/media/`; removed the unused
  `PHOTOS.video` and `PHOTOS.poster` entries from `src/config/constants.js`; removed the stale
  `/media/hero-poster.webp` line from the service-worker shell list in `public/sw.js`.
- **Testing performed:** `npm run build` and `npm run test:logic` / `npm run test:pages` after the
  change; a search of `src/`, `index.html`, `public/` and `tests/` found no remaining reference to
  any removed file.

---

## Entry 5 — Homepage stat strip no longer covers the hero video

- **Tool:** Freebuff (AI coding agent, working directly in the project folder).
- **Date:** 30 November 2026, after the 2.1.0 release.
- **Requested by the project owner:** the white strip of numbers appears on top of the hero video;
  it should not cover the video, the design should stay the same, and functionality should not change.
- **Cause (verifiable in the diff):** `src/pages/public/landing.js` placed the stat strip in a
  container with the Tailwind class `-mt-12`, a 48px negative top margin, so the strip overlapped
  the bottom of the hero by design.
- **Files modified:** `src/pages/public/landing.js` (one class: `-mt-12` → `mt-10`) and
  `src/styles/main.css` (a stale comment that described the overlap removed; no rule changed).
- **What did not change:** the strip markup, the four values, the card styling, the video, the
  pause control, routes and every other page.
- **How it was checked:** production build passed; 109 logic tests passed; 91 page renders passed;
  the live page was measured in a browser at 360, 768, 1024 and 1440px wide — the distance from the
  hero's bottom edge to the strip's top edge is 40px at every width and the two rectangles no longer
  intersect the video.

---

## Entry 1 — Release 2.1.0: real URLs, legal pages, WhatsApp sharing, documentation

- **Tool:** Freebuff (AI coding agent, working directly in the project folder).
- **Date:** 30 November 2026.
- **Requested by the project owner:** make the app use real URLs instead of `#` links, add About,
  Privacy and Terms pages, add a WhatsApp share button to every listing, and prepare a documented
  release — without changing the existing design.
- **Files modified (verifiable):**
  - New: `src/pages/public/about.js`, `src/pages/public/privacy.js`,
    `src/pages/public/terms.js`, `public/_redirects`, and the five release documents in this
    release (`CHANGELOG.md`, `AI_CHANGE_LOG.md`, `PROJECT_TIMELINE.md`, `KNOWN_ISSUES.md`,
    `WHAT-CHANGED.txt`).
  - Router: `src/router/router.js` (History API router, delegated link handling, legacy `#/`
    migration), `src/router/routes.js` (three new public routes).
  - Layouts and navigation: `src/layouts/publicLayout.js`, `src/layouts/appLayout.js`,
    `src/layouts/brand.js`.
  - Sharing and SEO: `src/pages/marketplace/listingDetail.js` (WhatsApp message builder and share
    button), `src/utils/seo.js` (per-page entries, absolute canonicals), `src/utils/icons.js`
    (`share` icon), `public/sitemap.xml`, `public/robots.txt`, `public/404.html`, `index.html`.
  - Link conversion touched 52 files in total; the diff against the 29 November archive shows the
    changes are link/route related plus the three new pages and the styles listed below.
  - Styles: `src/styles/main.css` — only `.policy-body`, `.policy-body ul`, `.link` and one
    selector update for the marketplace shortcut in the top bar.
  - Tooling and metadata: `vite.config.js` (base `/`), `package.json` and `package-lock.json`
    (version `2.1.0`), `.gitignore`, `README.md` (deployment and documentation sections),
    `tests/pages.smoke.mjs` (test URL updated for real paths).
- **Description of changes:** the hash router was replaced with a History API router
  (`pushState`, `popstate`, click interception that still allows modifier-clicks and new tabs);
  every internal `#/...` link became a real path; three long-form pages were written to describe
  the demo honestly; every listing detail page got a plain `wa.me` share link with a prefilled
  message; deep-link deployment rules and documentation were added.
- **Testing performed on 30 November 2026:**
  - `npm run build` — passed (Vite 7, production build written to `dist/`).
  - `npm run test:logic` — 109 passed, 0 failed.
  - `npm run test:pages` — 91 page renders checked, 0 failed.
  - A jsdom routing check: in-app navigation to `/about` without a reload, canonical tag
    `https://agrinova.pk/about`, privacy page sections, legacy `#/marketplace` → `/marketplace`,
    correct WhatsApp share text, deep render of `/marketplace/:id`, and an unknown path rendering
    the 404 page with `noindex, follow`.
  - An asset-reference scan of the source: every referenced image, video, font and manifest file
    exists in `public/` (two apparent hits were an example path in a doc comment and a template
    string, not real references).
  - **Not performed:** a real-browser visual check. No Chromium/Playwright browser was available in
    the working environment at the time, so appearance was verified at the DOM level only.
- **Limitations introduced by this work:** per-listing social preview images still require a
  server; the domain constant is still a placeholder.

---

## Entry 2 — Video layer: homepage loop and sign-in/registration panels

- **Tool:** AI assistant (name not recorded in the project).
- **Date:** 29 November 2026, afternoon and evening.
- **Requested by the project owner:** give the homepage a cinematic hero video in place of the
  still photograph, and use the same footage behind the sign-in and registration panels.
- **Files modified (verifiable from the archive timestamps):**
  `public/media/hero-dashboard.mp4`, `public/media/hero-dashboard-1600.mp4`,
  `public/media/hero-dashboard-poster.jpg`, `public/media/hero-auth.mp4`,
  `src/config/constants.js`, `src/components/bgVideo.js`, `src/pages/public/landing.js`,
  `src/pages/public/login.js`, `src/pages/public/register.js`, `src/styles/main.css`,
  `src/pages/farmer/dashboard.js`, `src/pages/marketplace/marketplace.js`,
  `REDESIGN_NOTES.md`.
- **Description of changes:** a looping field-and-dashboard clip was composed and rendered frame by
  frame (360 frames, 1/30 s steps, last frame matching the first), a tall crop of the same footage
  was made for the auth panels, and a shared background-video component was added with pause
  controls, posters and phone/reduced-motion/Data-Saver guards. Two additional loops
  (`market-loop.mp4`, `harvest-loop.mp4`) were added for section headers.
- **Testing performed:** the project's notes record a dedicated video check script
  (`_tools/hero-video/check.mjs`, playback, pause control, phone fallback) plus the logic and page
  tests of that phase. The exact console output of those runs is not preserved in the project, so
  only their description is reported here.
- **Evidence:** `AgriNova-Stage2-HeroVideo-Auth-2026-11-29.zip` differs from the redesign archive
  by exactly one file, `public/media/hero-auth.mp4`, with the source changes above dated
  29 November 18:20–18:22.

---

## Entry 3 — Stage 2: complete UI/UX redesign

- **Tool:** AI assistant (name not recorded in the project).
- **Date:** 28–29 November 2026.
- **Requested by the project owner:** rebuild the whole product on one premium agricultural design
  system on the same architecture, keeping every route, role and workflow.
- **Files modified:** effectively the entire front end — `src/styles/main.css` (design system),
  every page module under `src/pages/`, `src/layouts/`, `src/components/`, `src/config/constants.js`,
  `src/router/`, the seed data, and new photography and PWA files under `public/`. Design decisions
  are recorded in `REDESIGN_NOTES.md`.
- **Description of changes:** one design system and one navigation shell for every screen; every
  page rebuilt with a purpose-matched photographic header; five role dashboards, a redesigned
  marketplace and listing detail, nine admin pages, installable-app files, SEO metadata, and a
  test suite.
- **Testing performed (as recorded in `REDESIGN_NOTES.md`):** `npm run test:logic` — 109 passed;
  `npm run build` — passed; a browser smoke test on the dev server for the homepage, sign-in,
  farmer dashboard and marketplace. The original run logs are not stored in the project.
- **Evidence:** `AgriNova-Stage2-Redesign.zip`, with file timestamps between 28 November 04:22 and
  29 November 16:51.

---

## Entry 4 — Initial AgriNova build (before Stage 2)

- **Tool:** AI assistant (name not recorded).
- **Date:** unknown. No archive, commit or dated file survives from this phase.
- **Requested by the project owner:** build the first working version of the platform.
- **Files modified:** unknown in detail. The current project documents that the earlier version used
  a hash router and the `lucide` icon package, and that it had the same routes, roles and
  workflows.
- **Description of changes:** the original application shell, roles, services layer, harvest and
  marketplace flows, inquiry and booking workflows, two-level approval, and the first visual design.
- **Testing performed:** not recorded and not verifiable.
- **Status:** **historical details not independently verified.** This entry exists for completeness
  of the timeline and should not be treated as a confirmed record.

---

## About this log

From the 2.1.0 release onward, each AI-assisted change should add an entry here with: the tool
name, the date, what was asked, which files changed, how it was tested, and what could not be
verified. The same change should add a section to `CHANGELOG.md`.
