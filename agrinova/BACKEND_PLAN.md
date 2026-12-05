# AgriNova Backend Plan (Stage 2) — for Freebuff

**Dec 4, 2026 · @rose**

Yeh AgriNova ka Stage 2 backend ka mukammal plan hai: Node.js + Express + MySQL + Prisma, JWT login, aur ML service (ML plan ka Phase 7) ke saath jorna. Plan maujooda frontend (v2.1.0) ke asli data aur services se banaya gaya hai, is liye har table, endpoint aur rule wahi hai jo frontend pehle se karta hai, bas ab server par.

> **Note (owner):** Teen faisle abhi nahi diye gaye the, is liye defaults le liye gaye hain. Badalna ho to bata dein, warna yehi chalenge:
>
> - **ORM:** Prisma.
> - **MySQL:** Windows par seedha install (Docker nahi, 8 GB RAM ki wajah se).
> - **Login:** shuru mein email + password. Phone OTP baad mein, jab SMS provider tay ho.

---

## Freebuff ko dene wala prompt

```
Read BACKEND_PLAN.md fully. Then do Phase 0 only.
When the phase is finished, stop. Show me what you created, give me the exact
commands to run, explain each command in one simple sentence, and wait for me
to say "next" before you start the next phase.
Do not change anything in the existing frontend until Phase 8.
```

---

## Rules for freebuff (read first)

AgriNova is a farm-to-market platform for Pakistani farmers. The frontend (v2.1.0, vanilla JS + Vite + Tailwind 4) is finished and currently stores everything in the browser (`src/services/db.js`, `localStorage`). This task builds the real backend, in a new `backend/` folder, so the same screens work against a server and a MySQL database.

- The frontend is the specification. The data shapes, validation messages, statuses and business rules in `src/services/*.js` define what the backend must do. Read the matching service file before building each module. If this plan and the frontend disagree, stop and ask the owner; do not silently pick one.
- Scope: work only in `backend/` until Phase 8. Phases 8 and 9 are the only phases that edit the frontend, and only the files they list.
- Machine: Windows 11, PowerShell, 8 GB RAM, MySQL installed natively, no Docker.
- Beginner owner: plain JavaScript (ES modules), simple code, short comments, small functions. Explain every terminal command in one plain sentence before running it.
- One phase at a time: finish, show the result, stop, wait for "next".
- Never trust the client: role, user id and ownership come from the verified token and the database, never from the request body.
- Secrets: only in `.env`, which is git-ignored. Provide `.env.example` with fake values. Never print or commit a real secret.
- Money and weights: `DECIMAL`, never floating point. Kilograms are the base unit.
- Every endpoint has input validation (Zod), an authorization check, a consistent error format, and at least one test.
- Honest reporting: say what was tested and what was not. A phase is done only when its checkpoint was actually run.
- When something fails: show the error and the fix you tried. Do not skip the step.

## Final technology decisions

| Need | Choice | Wajah |
|---|---|---|
| Language | JavaScript (ES modules), no TypeScript for now | Frontend wali hi language; TypeScript baad mein ho sakta hai |
| Runtime | Current Node.js LTS (check nodejs.org, pin the version in `.nvmrc` and `engines`) | Stable, long support |
| Web framework | Express 5 | Sab se zyada tutorials, beginner-friendly |
| Database | MySQL 8.4 LTS Community Server | Pehle se tay kiya hua plan |
| ORM and migrations | Prisma | Schema file se tables aur migrations khud banti hain |
| Validation | Zod | Har request server par check hoti hai |
| Passwords | bcryptjs (cost 12) | Windows par install ka masla nahi |
| Tokens | `jsonwebtoken`: access 15 min, refresh 7 days (rotating, stored hashed in DB) | Logout aur theft detection mumkin |
| Security middleware | helmet, cors (one allowed origin), express-rate-limit, cookie-parser | Basic hardening |
| File upload | multer (memory) + sharp (resize, convert to WebP) | Photo ab base64 nahi, file |
| Logging | pino + pino-http, with a request id | Errors dhoondna aasaan |
| API docs | `openapi.yaml` + swagger-ui-express at `/api/docs` | Frontend aur backend ka contract |
| Tests | Vitest + Supertest, separate test database | API ke tests |
| Dev runner | `node --watch` | nodemon ki zaroorat nahi |

**Jo abhi nahi hoga:** Redis, queues, Docker, microservices, GraphQL, WebSocket. Yeh sab is size ke project ke liye zaroorat se zyada hain, aur 8 GB laptop par bojh bante hain. Notifications ke liye frontend ki tarah polling kaafi hai (har 30 second).

---

## Phase 0: Setup aur folder structure

**Goal:** ek khali lekin chalta hua server jo database se jura ho, aur `GET /api/v1/health` jawab de `{"status":"ok","db":"up"}`.

**Owner ke install karne ke kaam (freebuff yeh nahi kar sakta):**

1. Node.js LTS (nodejs.org) aur Git.
2. MySQL Community Server 8.4 LTS plus MySQL Workbench. Installer mein "Development Computer" chuno (kam RAM leta hai), port 3306 rehne do, root password yaad rakho.
3. Workbench mein yeh SQL chalao (do database: development aur test, aur ek limited user, taake app root se na chale):

```sql
CREATE DATABASE agrinova_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE agrinova_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'agrinova_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON agrinova_dev.* TO 'agrinova_app'@'localhost';
GRANT ALL PRIVILEGES ON agrinova_test.* TO 'agrinova_app'@'localhost';
```

Prisma ko migrations ke liye ek temporary "shadow" database banane ki ijazat chahiye. Agar Prisma us par shikayat kare, to freebuff ko `GRANT CREATE, DROP ON *.*` ka ek alag development-only user batane ko kaho aur wajah samjhao.

**Freebuff ka kaam:** is structure ko `backend/` mein banao:

```
backend/
  package.json  .nvmrc  .env.example  .gitignore  openapi.yaml  README.md
  prisma/       schema.prisma  migrations/  seed.js
  src/
    server.js               starts the HTTP server
    app.js                  builds the Express app (so tests can import it)
    config/env.js           reads and validates environment variables with Zod
    db/prisma.js            one shared Prisma client
    middleware/             requestId, auth, requireRole, validate, upload, rateLimit, errorHandler
    lib/                    errors.js, units.js (kgFor), geo.js (distance), notify.js, audit.js, pagination.js
    integrations/           mlClient.js (Phase 7)
    modules/                auth, users, harvests, marketplace, inquiries, services,
                            bookings, sharedLogistics, notifications, admin, recommendations
                            (each: routes.js, controller.js, service.js, schema.js)
  uploads/                  git-ignored; image files in development
  tests/
```

`.env.example` must list (with fake values): `NODE_ENV`, `PORT=4000`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN=http://localhost:5173`, `COOKIE_SECURE=false`, `UPLOAD_DIR=uploads`, `ML_SERVICE_URL=http://127.0.0.1:8000`, `ML_TIMEOUT_MS=5000`. `env.js` must refuse to start if a required variable is missing or a secret is shorter than 32 characters.

**Commands the owner will run** (PowerShell, in `backend/`): `npm install` (libraries install), `copy .env.example .env` (then fill real values), `npx prisma migrate dev` (tables banao), `npm run dev` (server chalao).

**Checkpoint:** opening `http://localhost:4000/api/v1/health` shows `{"status":"ok","db":"up"}`, and stopping MySQL makes it show `"db":"down"` with HTTP 503. Stop and report.

---

## Database design (MySQL, Prisma)

Yeh design frontend ke maujooda records (`db.js` collections aur services) se banaya gaya hai. Enum ki values bilkul wahi rakho jo frontend use karta hai, warna screens toot jayengi.

**General rules:** table names `snake_case`, Prisma models `PascalCase` with `@@map`. Ids = Prisma `cuid()` strings (frontend pehle se string ids use karta hai aur URL mein `/marketplace/:id` hai). Har table mein `created_at`, `updated_at`. Paisa `DECIMAL(12,2)` ya `(14,2)`, weight kg mein `DECIMAL(14,2)`. Dates `DATE`, timestamps UTC. Foreign keys `ON DELETE RESTRICT` (data delete nahi, status badalta hai), siwaye child rows jo parent ke saath jaati hain.

| Table | Key columns | Notes |
|---|---|---|
| `users` | role (`farmer`, `buyer`, `storage_provider`, `transport_provider`, `admin`), email (unique, lowercase), password_hash, full_name, phone, province, district, tehsil, village, address, farm_size, land_unit, soil_type, irrigation, experience_years, business_name, description, registration_status (`pending`, `approved`, `rejected`), registration_note, active, failed_login_count, locked_until, last_login_at | Farmer aur buyer signup par `approved`, provider `pending`. Admin kabhi signup se nahi banta |
| `refresh_tokens` | user_id, token_hash (unique), family_id, expires_at, revoked_at, replaced_by, user_agent, ip | Rotation aur reuse detection |
| `user_preferences` | user_id (PK), email_updates, booking_alerts, market_digest, compact | Frontend mein abhi `localStorage` mein hai |
| `images` | owner_type (`user`, `harvest`, `service`), owner_id, url, position, is_cover | Frontend ke `photos` arrays ki jagah. Index `(owner_type, owner_id)` |
| `harvests` | farmer_id, crop, category, quantity, unit, quantity_kg, price_per_unit, harvest_date, province, district, village, grade, description, listing_status (`draft`, `published`, `sold`), availability (`available`, `reserved`, `sold`), admin_note | `quantity_kg` server hisaab karta hai (`kgFor`). Index `(listing_status, availability, crop, district)` |
| `services` | provider_id, kind (`storage`, `transport`), title, storage_type, vehicle_type, province, district, capacity_kg, available_capacity_kg, price_per_kg_per_month, base_fee, price_per_km, facilities (JSON), transport_types (JSON), service_areas (JSON), description, listing_status (`pending`, `approved`, `rejected`), availability (`available`, `unavailable`), admin_note | Storage aur transport ke columns kind ke hisaab se null |
| `service_crops` | service_id, crop | Storage kaun si crops leta hai (logistics query mein filter hota hai) |
| `inquiries` | harvest_id, farmer_id, buyer_id, quantity, offered_price, message, status (`pending`, `accepted`, `declined`, `withdrawn`), reply, buyer_phone, farmer_phone, answered_at | Crop aur names join se aate hain, copy nahi hote |
| `bookings` | kind, service_id, provider_id, farmer_id, crop, quantity_kg, date, duration_months, pickup_location, destination, distance_km, estimated_cost, status (`pending`, `accepted`, `rejected`, `completed`, `cancelled`), provider_note, shared_plan_key, responded_at, completed_at, cancelled_at | `estimated_cost` server hisaab karta hai (client ka bheja hua nahi) |
| `notifications` | user_id, title, message, type, is_read | Index `(user_id, is_read, created_at)` |
| `activities`, `activity_users` | title, message, type; (activity_id, user_id) | Platform activity feed, user-wise filter |
| `reports` | reporter_id, target_type (`harvest`, `service`, `user`), target_id, reason, status (`open`, `resolved`, `dismissed`), admin_note | Admin moderation |
| `recommendations` | farmer_id, input (JSON), recommended_crop, app_crop, probability, alternatives (JSON), confidence, model_used, engine (`ml` or `rules`), model_version | ML service ka natija aur history |
| `shared_plan_responses` | plan_key, farmer_id, response (`accepted`, `declined`) | Unique `(plan_key, farmer_id)`. Abhi `localStorage` mein hai |
| `districts` | province, name, latitude, longitude | `src/data/locations.js` se seed. Distance ke liye |

**Seed** (`prisma/seed.js`):

1. `districts` hamesha.
2. Pehla admin `ADMIN_EMAIL` aur `ADMIN_PASSWORD` se (env se, koi hard-coded password nahi).
3. Sirf `NODE_ENV=development` mein `src/data/seed.js` ka demo data (accounts `*@agrinova.demo`, password env `DEMO_PASSWORD` se); production mein demo accounts kabhi nahi.

**Do points jo frontend se behtar karne hain:**

- Shared-logistics ka `planKey` frontend mein `crop-district-index` hai, jo data badalne par badal jata hai. Backend mein stable key banao: `hash(crop + sorted harvest ids)`.
- "Ek harvest par ek buyer ka ek hi pending inquiry" ka rule database mein partial unique index se nahi lag sakta (MySQL mein nahi). Isse transaction mein harvest row lock kar ke check karo.

---

## Authentication aur security

**Login ka design**

- **Register:** `POST /api/v1/auth/register/:role`, role sirf URL se aata hai (`farmer`, `buyer`, `storage_provider`, `transport_provider`). `admin` kabhi nahi. Password kam az kam 8 characters (frontend abhi 6 maangta hai, Phase 8 mein wahan bhi 8 kiya jayega). Hash bcrypt cost 12. Provider ka `registration_status` = `pending`.
- **Login:** jawab hamesha ek hi jaisa: "Email or password is incorrect." (email ghalat ho ya password). Email na milne par bhi dummy hash compare karo taake response time se pata na chale. 5 ghalat koshishon par account 15 minute ke liye lock (`locked_until`). Suspended account par wahi paigham jo frontend dikhata hai.
- **Access token:** JWT, 15 minute, payload `{sub, role}`. JSON jawab mein aata hai; frontend ise sirf memory mein rakhe (`localStorage` mein nahi).
- **Refresh token:** 64 random bytes, httpOnly cookie (`Secure` production mein, `SameSite=Strict`, path `/api/v1/auth`), DB mein sirf hash. Har refresh par naya token (rotation). Purana token dobara use ho to poora `family_id` revoke (chori ka shak).
- **Same-site rakho:** development mein Vite proxy `/api` ko `localhost:4000` bhejta hai, production mein `app.` aur `api.` ek hi domain ke subdomains. Isse cookie aur CSRF ka masla aasaan rehta hai. Refresh endpoint JSON content type aur custom header `X-Requested-With: agrinova` bhi maangta hai.
- Har request par token verify ho aur user DB se load ho (`active`, role dobara check), taake suspend hote hi access band ho jaye.
- Logout refresh token revoke karta hai. Password badalne par us user ke saare refresh tokens revoke.

**Authorization:** `requireRole(...)` middleware frontend ke `src/auth/permissions.js` jaisa. Ownership har service function mein check hoti hai (farmer sirf apni harvest, provider sirf apni service, buyer sirf apni inquiry). Provider tab tak service nahi bana sakta jab tak uska registration `approved` na ho.

**Security checklist**

- Zod schemas `strict()` hon: unknown fields reject. `role`, `active`, `registration_status`, `listing_status` (admin ke siwa), `estimated_cost`, `quantity_kg` client se kabhi accept nahi (mass-assignment se bachao).
- Prisma ke parameterised queries; raw SQL mein string jorna mana.
- `helmet`, CORS sirf `CORS_ORIGIN` ke liye (credentials ke saath), JSON body limit 100 kb.
- Rate limits: poori API 300 requests / 15 min / IP; login aur register 10 / 15 min / IP; inquiry aur booking banana 30 / ghanta / user; upload 20 / ghanta / user.
- Uploads: har image 5 MB tak, tadad frontend ke `MAX_PHOTOS` jitni. File type magic bytes se check (sirf `Content-Type` par bharosa nahi), phir `sharp` se dobara encode (WebP, max 1000 px). Isse EXIF aur GPS location nikal jati hai, jo kisaan ke liye privacy ka masla hai.
- Privacy: phone aur email public endpoints mein kabhi nahi. Phone sirf us inquiry ya booking ki doosri party ko dikhta hai jab woh `accepted` ho.
- Errors: ek hi format, `{"error":{"code","message","fields","requestId"}}`. 4xx messages wahi human-friendly alfaz jo frontend ke validators mein hain. 5xx par generic paigham, stack trace kabhi nahi.
- Logs: pino `redact` se password, token, cookie chhupao.
- Admin actions `activities` mein likhe jayen (kaun, kya, kab).
- `npm audit` har phase ke end par; pagination ki hadd 50 rows.

---

## API specification (`/api/v1`)

Sab responses JSON. Lists mein `?page=1&pageSize=20` (max 50) aur jawab `{items, page, pageSize, total}`. Role ka matlab: **Public** = bina login, **Any** = koi bhi logged-in user, **Provider** = storage ya transport provider. Har route ka hissa `openapi.yaml` mein bhi likha jaye.

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /health` | Public | Server aur DB ki halat |
| `POST /auth/register/:role` | Public | Naya account |
| `POST /auth/login` | Public | Login, access token + refresh cookie |
| `POST /auth/refresh` | Cookie | Naya access token (rotation) |
| `POST /auth/logout` | Any | Refresh token revoke |
| `GET /auth/me` | Any | Maujooda user (bina password) |
| `POST /auth/change-password` | Any | Purana aur naya password |
| `PATCH /users/me` | Any | Profile update (whitelisted fields, email mil kar) |
| `GET` and `PUT /users/me/preferences` | Any | Notification preferences |
| `POST /uploads/images` | Any | Ek image upload (multipart `image`), jawab `{url}`; unattached files 24 ghante baad script se saaf |
| `GET /harvests/mine`, `GET /harvests/summary` | Farmer | Apni harvests aur dashboard counts |
| `POST /harvests` | Farmer | Nayi harvest (draft ya `publish:true`) |
| `GET`, `PATCH`, `DELETE /harvests/:id` | Farmer (owner), Admin read | Dekhna, badalna, mitana |
| `POST /harvests/:id/publish`, `/unpublish` | Farmer | Listing on ya off |
| `PATCH /harvests/:id/availability` | Farmer | `available`, `reserved`, `sold` |
| `GET /marketplace/listings` | Public | Search: `q, crop, category, province, district, minPrice, maxPrice, sort, page` |
| `GET /marketplace/listings/:id` | Public | Listing detail (farmer ki tafseel frontend ke `getListing` ke rules ke mutabiq) |
| `GET /marketplace/stats` | Public | Landing aur marketplace ke counts |
| `POST /inquiries` | Buyer | Inquiry bhejna |
| `GET /inquiries/mine` | Farmer, Buyer | Apni inquiries (role se tay hota hai kaun si) |
| `PATCH /inquiries/:id/respond` | Farmer | `accepted` ya `declined` + reply |
| `POST /inquiries/:id/withdraw` | Buyer | Pending inquiry wapas |
| `GET /services` | Farmer | Approved storage ya transport services (`kind`, `crop`, `district`) |
| `GET /services/:id` | Farmer, Owner, Admin | Ek service ki tafseel |
| `GET /services/mine`, `GET /provider/stats` | Provider | Apni services aur dashboard numbers |
| `POST /services`, `PATCH`, `DELETE /services/:id` | Provider (approved) | Listing banana, badalna, mitana |
| `POST /services/:id/toggle-availability` | Provider | Pause ya resume |
| `GET /bookings/estimate` | Farmer | Server-side cost estimate |
| `POST /bookings` | Farmer | Booking request (`sharedPlanKey` optional) |
| `GET /bookings/mine` | Farmer, Provider | Apni bookings |
| `POST /bookings/:id/respond` | Provider | `accepted` ya `rejected` (reject par note lazmi) |
| `POST /bookings/:id/complete` | Provider | Accepted booking mukammal |
| `POST /bookings/:id/cancel` | Farmer | Pending ya accepted booking cancel |
| `GET /shared-logistics/plans` | Farmer | Wo plans jin mein farmer shamil hai |
| `POST /shared-logistics/plans/:planKey/respond` | Farmer | `accepted` ya `declined` |
| `GET /notifications`, `GET /notifications/unread-count` | Any | List aur unread count |
| `POST /notifications/read-all`, `POST /notifications/:id/read`, `DELETE /notifications` | Any | Read mark ya clear |
| `GET /activities` | Any | Apni activity (admin ko sab) |
| `POST /reports` | Any | Harvest, service ya user ki shikayat |
| `POST /recommendations`, `GET /recommendations/mine` | Farmer | Crop advisor (ML, Phase 7) aur history |
| `GET /admin/overview` | Admin | Dashboard numbers |
| `GET /admin/users`, `PATCH /admin/users/:id/active` | Admin | Users aur suspend ya activate (admin ko suspend nahi kar sakte) |
| `GET /admin/registrations`, `POST /admin/registrations/:userId/review` | Admin | Provider registration approve ya reject |
| `GET /admin/service-listings`, `POST /admin/service-listings/:id/review` | Admin | Listing approve ya reject + note |
| `GET /admin/harvests`, `POST /admin/harvests/:id/take-down` | Admin | Marketplace se hatana + wajah |
| `GET /admin/bookings`, `/inquiries`, `/shared-logistics`, `/activities` | Admin | Platform bhar ki list |
| `GET /admin/reports`, `POST /admin/reports/:id/review` | Admin | Shikayat ka faisla |

**Status codes:** 200, 201 (bana), 204 (khali), 400 (bura input), 401 (login nahi ya token expire), 403 (ijazat nahi), 404, 409 (conflict, jaise duplicate email ya pending inquiry), 413 (file bari), 422 (validation), 429 (rate limit), 502 aur 504 (ML service). Dusre user ki cheez par 404 bhi theek hai taake pata na chale ke wo maujood hai.

---

## Business rules aur status flows (server par lagu)

Yeh rules frontend mein pehle se hain; ab server inhe force karega, kyunke browser ka code koi bhi badal sakta hai.

**Status flows** (sirf yeh transitions allowed, baaqi sab 409):

```
Booking:      pending -> accepted | rejected          (provider; reject par note lazmi)
              accepted -> completed                    (provider)
              pending | accepted -> cancelled          (farmer)
Inquiry:      pending -> accepted | declined           (farmer)
              pending -> withdrawn                     (buyer)
Harvest:      listing  draft <-> published ; published -> sold ; admin take-down -> draft
              availability  available <-> reserved -> sold
Service:      listing  pending -> approved | rejected  (admin)
              availability  available <-> unavailable  (provider, sirf approved par)
Registration: pending -> approved | rejected           (admin; sirf providers)
Report:       open -> resolved | dismissed             (admin)
```

**Rules**

1. **Do-level approval.** Koi service sirf tab public ya bookable hai jab `listing_status = approved`, `availability = available`, provider `registration_status = approved` aur provider `active`. Yeh ek hi helper function mein likho aur marketplace, services list, booking aur shared logistics sab wohi use karen. Suspended farmer ki harvests bhi public aur logistics se chhup jayen.
2. **Inquiry banana:** sirf buyer; harvest `published`; quantity harvest ki quantity se zyada nahi; ek buyer ki ek harvest par ek hi `pending` inquiry (transaction mein harvest row lock kar ke). Accept karne par harvest `reserved` ho jati hai aur dono phone numbers inquiry mein copy hote hain.
3. **Booking banana:** service approved aur provider approved. Storage: mahine kam az kam 1, crop `service_crops` mein, quantity `available_capacity_kg` se kam. Transport: pickup, destination, distance, quantity gaari ki capacity se kam. Date aaj ya mustaqbil ki (aaj ka din Asia/Karachi ke hisaab se).
4. **Cost server nikalta hai:** storage = quantity_kg x price_per_kg_per_month x months. Transport = base_fee + price_per_km x distance_km.
5. **Capacity (sab se nazuk rule).** Storage booking accept hone par capacity ghatti hai. Do providers ya do clicks ek saath aa jayen to bhi capacity manfi na ho, is liye ek hi atomic statement: `UPDATE services SET available_capacity_kg = available_capacity_kg - ? WHERE id = ? AND available_capacity_kg >= ?` aur dekho ke ek row badli. Zero row = "Not enough free capacity for this booking any more." Booking complete ho ya accepted booking cancel ho to capacity wapas judti hai, `capacity_kg` se zyada kabhi nahi. Yeh sab ek transaction mein.
6. **Delete rules:** `harvestService.deleteHarvest` aur `providerService.deleteService` ke jaise. Aur `updateService` / `updateHarvest` ke rules (jaise approved listing badalne par kya hota hai) pehle frontend file padh kar bilkul wahi rakho.
7. **Notifications aur activities** usi transaction mein banen jisme action hota hai, taake action ho aur notification na ho, aisa na ho. Events aur unka matn frontend ki services se copy karo: harvest published (farmer); nayi listing pending (sab admins); registration review (provider); listing review (provider); inquiry mili (farmer); inquiry ka jawab (buyer); booking request (provider aur farmer); booking accepted, rejected, completed, cancelled; harvest take-down (farmer); report bani (sab admins); report review (reporter).
8. **Shared logistics** `logisticsService.computePlans` ka server version: published aur available harvests, same crop, districts ka `haversine` fasla 70 km ya kam, alag alag farmers, kam az kam 2 participants. Transport: sab se sasti service jo total kg utha sake (default trip 120 km, warna sab se bari). Har farmer ka hissa kg ke tanasub se. Storage: sab se sasta jo crop leta ho aur capacity rakhta ho. Plan har request par database se banta hai (cron ki zaroorat nahi); chahiye to 60 second memory cache.
9. **Double click se bachao:** booking aur inquiry par `Idempotency-Key` header (optional) ya unique constraint, taake ek hi click do records na banaye.

---

## Build phases 0 se 9

Har phase ke end par: tests green, `npm audit` ka natija, `openapi.yaml` update, aur ek chhoti report (kya bana, kya test hua, kya nahi). Frontend Phase 8 tak bilkul purane tareeqe (`localStorage`) par chalta rahega, is liye semester project kabhi nahi tootay ga.

| Phase | Kya banana hai | Checkpoint (owner kya dekhega) |
|---|---|---|
| 0 | Setup, folder structure, env validation, `/health` | Health `db: up`, MySQL band karne par 503 |
| 1 | Prisma schema (upar wali tables), migration, `seed.js` (districts, admin, dev demo data) | Prisma Studio mein tables aur seed ke counts; ek se zyada baar seed chalane par duplicate nahi |
| 2 | Auth (register, login, refresh, logout, me, change-password), `PATCH /users/me`, preferences, middleware (auth, requireRole, validate, errorHandler, rateLimit), lockout | Bruno/Postman mein register, login, refresh, logout chalao. Ghalat password 5 baar, phir lock. Provider `pending` hota hai. `role` body mein bhejne se kuch nahi badalta |
| 3 | Image upload (`sharp`), harvests CRUD + publish, marketplace list, detail, stats | Photo upload ke baad EXIF nikal chuki hai. Marketplace mein sirf published harvests. Dusre farmer ki harvest edit karne par 403 ya 404 |
| 4 | Inquiries (create, respond, withdraw), notifications aur activities (endpoints + `notify.js` helper) | Pending duplicate par 409. Accept par harvest `reserved`. Notification dono taraf. Do parallel requests se duplicate nahi banta |
| 5 | Provider services, admin registrations, admin listings review, admin users, admin overview | Approved na hone tak service public nahi. Pending provider service nahi bana sakta. Admin ko suspend nahi kar sakte |
| 6 | Bookings (create, estimate, respond, complete, cancel) aur capacity | Do accept ek saath chalao (script), capacity kabhi manfi nahi. Cost server ke hisaab se. Purani date par 422 |
| 7 | Shared logistics, reports, baaqi admin lists, activities | Seed data par plans frontend ke jaise nikalte hain. Plan key data badalne par stable |
| 8 | Frontend migration (section neeche): `api.js`, services file by file, async fixes, Vite proxy | Pura app live backend par chalta hai. Page refresh par login qaim. Purana `localStorage` mode `semester-v2.1.0` git tag par safe hai |
| 9 | ML integration (Phase 7 of ML plan), OpenAPI mukammal, hardening, deployment tayyari | Crop advisor ML se jawab deta hai. ML service band ho to rule engine fallback. `/api/docs` mein har endpoint |

**Time ka andaza** (beginner ke liye freebuff ke saath, hafte mein chand ghante): Phases 0 se 2 pehla hissa, 3 se 6 sab se bara hissa, 7 se 9 aakhri hissa. Phase 6 aur Phase 8 sab se nazuk hain, in par zyada waqt rakho.

---

## Frontend migration (Phase 8)

Is phase mein pehli aur aakhri baar frontend ki files badalti hain. Pehle `git tag semester-v2.1.0` lagao, phir naye branch `backend-integration` par kaam karo; `main` tab tak na chhuo jab tak owner approve na kare. Purana `localStorage` version tag par hamesha safe rehta hai, is liye alag runtime switch ki zaroorat nahi.

Pehle ek naya `src/services/api.js`: `fetch` ka wrapper jo base `/api/v1` use kare, access token memory mein rakhe, `credentials: 'include'` bheje, 401 par ek baar refresh kar ke wohi request dobara kare (ek waqt mein sirf ek refresh), aur server ke error format ko `new Error(message)` bana de, taake pages ka maujooda `catch (e) { toast(e.message) }` waisa hi chalta rahe.

Har service file ka naya kaam (function ke naam aur arguments wahi rahen taake pages kam badlen):

| Frontend file | Ab kya karega |
|---|---|
| `db.js` | Delete. `localStorage` store, `seed.js` ka import (production bundle mein demo data nahi jana chahiye), `window.agrinovaDb`, `initDatabase` aur `resetDemoData` sab `main.js` aur Settings se hatao |
| `authService.js` | `/auth/*`. App start par `/auth/refresh` phir `/auth/me`; user memory mein cache (router har navigation par `getCurrentUser` bulata hai, har baar network nahi). `sessionStorage` wala session key khatam. Demo login buttons sirf development mein |
| `userService.js` | `updateProfile`, `changePassword`, preferences (ab async), admin ke `setUserActive`, `listUsers`, `countUsers` |
| `harvestService.js`, `marketplaceService.js` | `/harvests`, `/marketplace`, `/inquiries` |
| `providerService.js`, `bookingService.js` | `/services`, `/provider/stats`, `/bookings`. `bookingSummary` aur `estimateCost` client par rahen (live preview), lekin server ka hisaab hi final |
| `logisticsService.js` | `/shared-logistics`. Plan responses `localStorage` se server par |
| `notificationService.js` | Sirf `list`, `countUnread`, `markRead`, `markAllRead`, `clearAll`, `listActivities` API se. `push`, `pushMany`, `pushActivity` ke saare calls delete, ab server banata hai |
| `adminService.js` | `/admin/*`, `createReport` aur `reviewReport` |
| `recommendationService.js` | `getRecommendation` aur history `/recommendations` se (Phase 9) |
| `calculatorService.js` | Koi change nahi (pura math browser mein) |

**Sync se async:** yeh functions abhi seedhe array lautate hain aur ab `await` mangenge, aur inhe call karne wale pages mein loading skeleton (`components/ui.js` mein `loadingSkeleton` maujood hai) aur error state chahiye: `pendingRegistrations`, `pendingListings`, `allBookings`, `allHarvests`, `allServices`, `allInquiries`, `registrationsForReview`, `listReports`, `listForFarmer` aur `listForProvider` (bookings), `getBooking`, `listHarvestsForFarmer`, `getHarvest`, `summaryForFarmer`, `computePlans`, `listForFarmer` (logistics), `listingsForFarmer`, `marketplaceStats`, `countUnread`, `getProvider`, `listServices`, `providerStats`, `historyForFarmer`, `getUser`, `listUsers`, `countUsers`, `getPreferences`, `findItem`. Freebuff pehle `grep` se har call-site dhoondhe aur list bana kar dikhaye, phir badle.

**Baqi cheezein jo bhool jati hain:**

- **Photos:** `components/photos.js` abhi image ko base64 data URL banata hai. Ab har image `POST /uploads/images` par jaye aur wapas aaya `url` hidden `photos` input mein rahe. `utils/photos.js` ke `photosFrom` ko URLs samajhna sikhao.
- **Service worker:** `public/sw.js` same-origin GET ko stale-while-revalidate cache karta hai. `/api/` ko cache se bahar rakho, warna purana data dikhega.
- **Vite proxy:** `vite.config.js` mein `server.proxy['/api'] = 'http://localhost:4000'`, taake dev mein same-origin rahe (cookie aur CORS ke masle nahi).
- **Password:** frontend validator 6 ki jagah 8 characters.
- **Public pages:** About, Privacy aur Terms abhi saaf likhte hain ke yeh demo hai aur koi server nahi. Ab asli data jama ho raha hai, is liye in ka matn update karo (kaun sa data, kyun, kab tak).
- **Docs:** `KNOWN_ISSUES.md` ke item 1 aur 2 (koi backend nahi, simulated login) ab hal ho gaye; `README.md` mein chalane ke naye steps (do terminals: backend aur frontend).
- **Tests:** `tests/logic.test.mjs` ke pure functions wale tests rahen; `tests/pages.smoke.mjs` jo `localStorage` par chalta hai, ab ek mock `fetch` ya test backend par chalaya jaye.

**Checkpoint:** farmer, buyer, storage, transport aur admin, paanchon accounts se poora flow browser mein chalao: signup, harvest publish, inquiry, accept, service approval, booking, complete. Page refresh par login qaim rahe, aur dusre browser mein wohi data nazar aaye (yehi asli saboot hai ke ab data server par hai).

---

## ML service ko jorna (ML plan ka Phase 7, yahan Phase 9)

**Maujooda halat:** `ml/` mein ML plan ke Phases 0 se 6 mukammal hain, yani FastAPI service `http://127.0.0.1:8000` par `GET /health`, `GET /model-info` aur `POST /predict` deti hai. Freebuff pehle asli contract check kare: `ml/models/metadata.json`, `ml/service/main.py` padhe aur `/docs` (Swagger) dekhe. Agar asli contract is section se alag ho to `mlClient.js` asli ke mutabiq banao aur owner ko batao.

**Backend ka kaam**

1. `src/integrations/mlClient.js`: native `fetch` + `AbortController`, timeout `ML_TIMEOUT_MS`, URL `ML_SERVICE_URL`. Sirf yahi file ML se baat karti hai.
2. `POST /recommendations` (Farmer): Zod se validate (ML ki hard limits: ph 3 se 10, temperature -5 se 50, humidity 0 se 100, rainfall 0 se 600, N, P, K 0 se 300). Soil ke chaaron fields (`nitrogen, phosphorus, potassium, ph`) ya sab maujood ya sab ghair-maujood; adha-adhoora 422. Phir ML ko call, natija `recommendations` table mein (`engine = ml`, `model_version`, `model_used`).
3. **Fallback:** ML band ho, timeout ho ya 5xx de to frontend ka rule engine (`KNOWLEDGE` table, `recommendationService.js`) backend mein `modules/recommendations/ruleEngine.js` mein jyon ka tyon port karo aur `engine = rules` ke saath jawab do. Rainfall ki unit ka dhyan: ML mm per month leta hai jabke rule engine ki ranges seasonal total hain, is liye fallback mein `monthly x growingMonths[crop]` karo (wheat 5, sugarcane 10, potato 4, vegetables 5 ML plan ke mutabiq; rice 4, maize 4, cotton 6, citrus 12 farz kiye gaye, owner se confirm karwao).
4. ML ka 422 (ghalat input) 400 bana kar saaf paigham ke saath; ML ka band hona ya timeout fallback se handle, user ko error nahi.
5. `GET /recommendations/model-info` (Farmer): ML ka `/model-info` proxy (model ka naam, version, accuracy, kin crops par synthetic data) "About this advisor" panel ke liye.
6. `GET /health` mein `ml: up | down` bhi (30 second cache), lekin ML down hone par poora health 503 nahi hota.
7. Browser ML se kabhi seedha baat nahi karta. ML service sirf `127.0.0.1` par sunti hai.

**Jawab ka shape** (purane frontend fields qaim, naye fields izafa):

```json
{
  "recommended": {"crop": "Wheat", "specificCrop": "wheat", "score": 83, "probability": 0.83, "factors": []},
  "alternatives": [{"crop": "Fruits", "specificCrop": "mango", "score": 7}],
  "confidence": "high",
  "modelUsed": "full",
  "engine": {"isTrainedModel": true, "label": "RandomForest", "version": "1.0.0", "note": "..."},
  "notes": ["Wheat predictions rely on synthetic training data."],
  "inputWarnings": [],
  "input": {}, "createdAt": "..."
}
```

`score` = `round(probability x 100)`, `crop` = ML ka `appCrop` (taake frontend ke `CROPS` ke naam, tasveer aur marketplace filters wahi rahen), `specificCrop` = ML ka `crop`. Fallback mein `isTrainedModel` false aur purana label.

**Frontend ki do files** (Phase 9 mein, aur sirf yeh): `src/services/recommendationService.js` aur `src/pages/farmer/cropRecommendation.js`:

- Rainfall ka label "Average monthly rainfall in the growing season (mm)" help text ke saath.
- Soil values ke liye checkbox "I don't know my soil values": tick karne par soil fields chhup jayen aur request weather-only jaye. Confidence kam dikhe.
- Result mein top-3 crops probability bars ke saath, confidence badge (high, medium, low), model ka naam aur version, factors (aapki value vs typical range), aur `notes` (synthetic data wali). "Rule-based demo engine" wala banner `engine` ke data se chale. Fallback ho to saaf banner: "AI service is unavailable, showing a rule-based estimate."

**Chalane ka tareeqa** (chaar terminals, 8 GB par theek): MySQL (service ke taur par pehle se), phir `ml/` mein `.venv\Scripts\Activate.ps1` aur `uvicorn service.main:app --host 127.0.0.1 --port 8000`, phir `backend/` mein `npm run dev`, phir frontend mein `npm run dev`. Freebuff ek `scripts/start-dev.ps1` bhi banaye jo yeh teeno ek saath kholay.

**Tests:** ML ko stub server se mock karo. Cases: ML theek, ML timeout par fallback, ML ka 422 par 400, partial soil par 422, weather-only request, aur jawab ka shape.

**Checkpoint:** wheat jaisi input par farmer ko ML ka jawab (`engine.isTrainedModel = true`) milta hai. ML service band karo to usi form par fallback jawab aur banner aata hai, aur dobara chalane par ML wapas. Stop aur report.

---

## Testing, acceptance checklist aur deployment

**Tests** (Vitest + Supertest, alag database `agrinova_test`, har test file se pehle saaf):

- **Auth:** role URL se aata hai, `admin` register nahi hota, ghalat password par lockout, refresh rotation, purana refresh token dobara use karne par poori family revoke.
- **Authorization matrix:** ek table se generate hone wale tests: har role x har route group, expected 200 ya 403 ya 404.
- **Business rules:** do-level approval, duplicate pending inquiry par 409, galat status transition par 409, cost ka hisaab, purani date par 422.
- **Capacity race:** 20 parallel `respond accepted` calls, capacity kabhi manfi nahi aur jitni booking fit hoti hain utni hi accept hoti hain.
- **Validation:** unknown field par 422; `role`, `active`, `estimated_cost` body mein bhejne se asar nahi.
- **Uploads:** `.jpg` naam ki text file reject; saaf hone ke baad image mein EXIF nahi.
- **Privacy:** public endpoints ke jawab mein email aur phone kahin nahi.
- **Logistics parity:** seed data par purana frontend `computePlans` aur naya server version ek jaise plans aur totals dein.
- **Coverage:** services layer par kam az kam 80%. Ek Bruno ya Postman collection `backend/docs/` mein.

**Acceptance checklist** (freebuff tab tick kare jab chala kar dekh le):

- [ ] Phases 0 se 9 ke checkpoints sab chale aur report mein likhe.
- [ ] `npm test` sab green; `npm audit` mein koi high ya critical masla nahi.
- [ ] Har endpoint `openapi.yaml` aur `/api/docs` mein hai.
- [ ] Paanchon roles ka poora flow browser mein live backend par chala.
- [ ] Dusre browser mein wohi data dikhta hai.
- [ ] Koi secret ya `.env` git mein nahi; `.env.example` maujood.
- [ ] Production build (`npm run build`) mein demo seed data aur `agrinovaDb` nahi.
- [ ] ML service band hone par crop advisor fallback par chalta hai.
- [ ] `README.md` mein chalane ke steps (MySQL, backend, ML, frontend) aur har env variable ka matlab.
- [ ] Git tag `semester-v2.1.0` ab bhi purana chalta hua version deta hai.

**Deployment** (abhi zaroori nahi, lekin design isi ke liye hai):

- Image upload ko Phase 3 mein ek `storage` interface ke peeche rakho (`saveImage(buffer) -> url`), abhi local folder, baad mein Cloudflare R2 ya S3 bina baqi code badle.
- Frontend Netlify ya Cloudflare Pages par (`public/_redirects` pehle se hai), backend Render, Railway ya VPS par, managed MySQL. Dono ek hi domain ke subdomains (`app.` aur `api.`), `COOKIE_SECURE=true`.
- Deploy par `npx prisma migrate deploy` (migrate dev nahi), `NODE_ENV=production`, demo seed band.
- Rozana `mysqldump` backup. Free hosting tiers par pehli request sust ho sakti hai (cold start), demo se pehle ek baar khol lo.
- ML service backend ke saath ek hi private network par, public internet par nahi.

---

## Kaam shuru karne ka tareeqa (owner ka prompt)

```
Read the complete AgriNova Backend Plan (Stage 2).

Follow every requirement exactly.

Start Phase 0 only.
Do not skip any step.
Do not start Phase 1 until I approve Phase 0 by saying "next".

Keep the existing frontend unchanged until Phase 8.

Use beginner-friendly JavaScript ES modules.
Explain every command and implementation in simple Urdu-English.

At the end of each phase:
1. Show all created and modified files.
2. Explain what was implemented.
3. Give exact commands to run.
4. Run tests and show actual results.
5. Report npm audit results.
6. Verify the phase checkpoint.
7. Stop and wait for my approval.
```
