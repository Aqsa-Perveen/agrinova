# AgriNova backend

Yeh AgriNova ka server hai (Stage 2). Frontend abhi waisa hi hai — Phase 8 tak us mein
koi tabdeeli nahi hoti. Abhi **Phase 0 se 5** mukammal hain: server chalta hai,
`.env` check karta hai, `/api/v1/health` database ki halat batata hai, database mein
15 tables + 72 districts + admin + demo data hai, asli login (register, login,
refresh, logout, password change, profile) kaam karta hai, aur photo upload,
harvests, marketplace, buyer inquiries, notifications/activities, provider services
(storage/transport listing) aur admin ka poora panel bhi chalte hain.

## Pehli baar chalane ke liye (PowerShell, is folder mein)

```powershell
npm install                 # libraries install karta hai (ek dafa)
copy .env.example .env      # .env banata hai; ab is mein asli password aur secrets likhein
npm run check:env           # .env check karta hai, server start kiye baghair
npx prisma generate         # Prisma client banata hai
npx prisma migrate dev      # tables banata hai (migrations/ se)
npm run db:seed             # districts, admin aur demo data bharta hai (ek dafa)
npm run dev                 # server chalu: http://localhost:4000
```

Phir browser mein kholen: <http://localhost:4000/api/v1/health>

### Agar `npx prisma migrate dev` shadow database ka error de

Prisma ko migrations banane ke liye ek temporary "shadow" database chahiye. Agar error
aaye `could not create the shadow database`, to Workbench mein yeh chalaen (sirf
development laptop par):

```sql
GRANT CREATE, DROP ON *.* TO 'agrinova_app'@'localhost';
```

Yeh `agrinova_app` user ko database banane aur girane ki ijazat deta hai. Production
database par yeh nahi dena — wahan migrations ek alag migration user se chalti hain.
Maine yeh hal yahan MySQL 8.4 par test kiya: grant ke baad command `Already in sync` keh
kar kamyab hui.

- Database chal raha ho: `{"status":"ok","db":"up"}`
- Database band ho: HTTP 503 aur `{"status":"error","db":"down"}`

### Seed: admin aur demo data

`npm run db:seed` do cheezein karta hai:

1. **Pehla admin** `.env` ke `ADMIN_EMAIL` aur `ADMIN_PASSWORD` se banata hai (ya update
   karta hai). Password code mein kahin nahi hota.
2. **Demo data** sirf tab jab `NODE_ENV=development` ho: 14 farmers, 4 buyers, 5 storage
   aur 5 transport providers, 2 demo admins, 17 harvests, 16 services, 7 bookings,
   3 inquiries, notifications, activities, reports. Sab accounts ka email
   `@agrinova.demo` hai aur password `.env` ka `DEMO_PASSWORD`.

Seed **idempotent** hai: jitni baar chalao, duplicate records nahi bante. Dhyan rahe ke
seed dobara chalane par admin ka password `.env` wali value par wapas set ho jata hai.

Demo login ke liye misal: `farmer@agrinova.demo`, `buyer@agrinova.demo`,
`storage@agrinova.demo`, `transport@agrinova.demo`.

Frontend ke one-click demo buttons aur sign-in page par likha password `DemoTest@2026` hai
(`src/config/constants.js`). Seed wahi password deta hai jo `.env` ke `DEMO_PASSWORD` mein ho,
is liye seed chalane se pehle `DEMO_PASSWORD="DemoTest@2026"` set karein. Password badalna ho
to frontend ka constant bhi badlein aur frontend dobara build karein.

Tables dekhne ke liye (browser mein database viewer khulta hai):

```powershell
npm run db:studio
```

## Commands ka matlab

| Command | Kya karta hai |
|---|---|
| `npm install` | `package.json` mein likhi libraries ko `node_modules` mein laata hai |
| `copy .env.example .env` | settings ki nakal banata hai; `.env` git mein nahi jata |
| `npm run check:env` | `.env` ki values check karta hai aur ghalat ho to saaf batata hai |
| `npx prisma generate` | Prisma ka client code banata hai (schema se) |
| `npx prisma migrate dev` | database se jurta hai aur migrations lagata hai (shadow database ki ijazat chahiye, upar dekhen) |
| `npm run db:seed` | districts, admin aur (development mein) demo data bharta hai; dobara chalane par duplicate nahi banta |
| `npm run db:studio` | Prisma Studio kholta hai — browser mein tables aur data dekhne ke liye |
| `npm run dev` | server chalata hai aur file badalne par khud restart karta hai |
| `npm test` | tests chalata hai; database wale tests MySQL ke baghair khud ko skip kar dete hain |

## Structure

```
backend/
  prisma/schema.prisma      database schema (15 tables)
  prisma/migrations/        tayyar migrations (database inhi se banta hai)
  prisma/seed.js            districts + admin + development demo data
  prisma/data/districts.js  72 districts (frontend locations.js se)
  src/config/env.js         .env padhta aur check karta hai (Zod)
  src/db/prisma.js          ek shared Prisma client
  src/middleware/           requestId, error handler, rate limit, auth
  src/lib/                  errors, logger, catalog (crops/units), storage (sharp)
  src/modules/health/       GET /api/v1/health
  src/modules/uploads/      POST /api/v1/uploads/images
  src/modules/harvests/     harvests CRUD, publish, availability
  src/modules/marketplace/  public listings, detail, stats
  src/modules/services/     provider services (storage/transport) aur provider stats
  src/modules/admin/        overview, users, registrations review, listing review
  src/app.js                Express app (tests isi ko import karte hain)
  src/server.js             server start + clean shutdown
  tests/                    Vitest + Supertest tests
  openapi.yaml              API contract
```

## Auth kaise kaam karta hai (Phase 2)

- `POST /api/v1/auth/register/:role` — role URL se aata hai (`admin` yahan nahi).
  Provider ka account `pending` banta hai, farmer/buyer ka `approved`.
- `POST /api/v1/auth/login` — 15 minute ka access token JSON mein, aur 7 din ka refresh
  token httpOnly cookie (`agrinova_refresh`) mein. Ghalat email aur ghalat password ka
  jawab ek hi hai: "Email or password is incorrect." 5 ghalat koshishon par account
  15 minute ke liye lock ho jata hai.
- `POST /api/v1/auth/refresh` — naya access token; cookie har dafa badalti hai
  (rotation). Purani cookie dobara aaye to poori session family revoke ho jati hai.
  Is request par header `X-Requested-With: agrinova` lazmi hai (CSRF se bachao).
- `POST /api/v1/auth/logout` — refresh token band, cookie clear.
- `GET /api/v1/auth/me` — maujooda user; password hash kabhi jawab mein nahi aata.
- `POST /api/v1/auth/change-password` — purana password lazmi; badalne par saare
  refresh tokens band.
- `PATCH /api/v1/users/me` — sirf whitelisted fields (role/active/status body se
  bhejne par 422). `GET`/`PUT /api/v1/users/me/preferences` — notification settings.

Poora contract `openapi.yaml` mein hai.

## Harvests, photos aur marketplace (Phase 3)

- `POST /api/v1/uploads/images` — multipart field `image` (JPEG, PNG ya WebP, max 5 MB).
  `sharp` photo ko seedha karta hai, bara hone par 1600px tak chhota karta hai, WebP
  banata hai aur **EXIF (GPS, camera, phone) hata deta hai**. Jawab: `{ url, width, height, bytes }`.
  File `uploads/images/` mein jati hai aur `/uploads/...` par serve hoti hai.
- `POST /api/v1/harvests` — draft banta hai; `publish: true` bhejein to seedha published.
  `quantityKg` server khud nikalta hai (kg 1, maund 40, ton 1000), `category` crop se aati hai.
- `GET /api/v1/harvests/mine` (`?page=&pageSize=`) aur `GET /api/v1/harvests/summary`.
- `PATCH`/`DELETE /api/v1/harvests/:id` — sirf owner; kisi aur ki harvest par **404**
  (taake pata na chale ke woh maujood hai). Khuli inquiry ho to delete **409**.
- `POST /:id/publish`, `POST /:id/unpublish`, `PATCH /:id/availability` — sirf allowed
  transitions: available <-> reserved, dono se sold; sold se wapas nahi (warna 409).
- `GET /api/v1/marketplace/listings` — sirf **published + available** harvests jin ka farmer
  active ho. Filters: `q, crop, category, province, district, minPrice, maxPrice, sort, page, pageSize`.
  Jawab `{ items, page, pageSize, total }`.
- `GET /api/v1/marketplace/listings/:id` — guest ko farmer ka pehla naam aur
  "(sign in to contact)" dikhta hai, phone `null`; owner, admin ya accepted buyer ko poora
  naam aur phone. `GET /api/v1/marketplace/stats` — public counts.

## Inquiries, notifications aur activities (Phase 4)

- `POST /api/v1/inquiries` — sirf **buyer**. Listing `published` honi chahiye aur
  quantity listing ki quantity se zyada nahi ho sakti (warna **422**). Ek buyer ki ek
  listing par sirf **ek pending** inquiry — dobara bhejne par **409**. Yeh check harvest
  row lock kar ke transaction mein hota hai, is liye do parallel clicks se bhi duplicate
  nahi banta. Farmer ko usi transaction mein notification aur activity jati hai.
- `GET /api/v1/inquiries/mine` — farmer ko mili hui inquiries, buyer ki bheji hui.
  `?status=` aur `?page=&pageSize=` chalti hain. Har item ke saath listing ka khulasa
  (`harvest`), crop aur dono names aate hain (copy nahi, join se).
- `PATCH /api/v1/inquiries/:id/respond` — sirf owner farmer, sirf `pending` par.
  `accepted` par harvest **reserved** ho jati hai aur dono phone numbers inquiry mein
  copy hote hain (tab hi contact dikhta hai); `declined` par sirf jawab. Buyer ko
  notification jati hai. Dobara jawab dene par **409**.
- `POST /api/v1/inquiries/:id/withdraw` — buyer apni pending inquiry wapas le sakta hai.
  Accepted ya declined par **409**.
- `GET /api/v1/notifications` (`?page=&pageSize=`) aur `/notifications/unread-count`;
  `POST /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications`.
  Har user sirf apni notifications dekhta hai.
- `GET /api/v1/activities` — apni activity feed; admin ko poori platform ki dikhti hai.
- Notification aur activity ka matn frontend ki services se bilkul wahi hai, aur woh
  asli action wali transaction mein banta hai (`src/lib/notify.js`), taake action ho
  magar notification na ho — aisa na ho.

## Provider services aur admin (Phase 5)

**Do-level approval:** provider ka registration pehle, phir us ki listing. Dono
`approved` hon, warna service na public hoti hai na bookable. Rule ek hi jagah hai
(`src/lib/visibility.js`), aur marketplace, services list aage chal kar bookings aur
shared logistics bhi wohi use karenge.

- `GET /api/v1/services` — sirf **farmer**; filters `kind, crop, district, page, pageSize`.
  Sirf approved + available listings jin ka provider approved aur active ho. Provider
  ka phone/email yahan kabhi nahi aata.
- `GET /api/v1/services/:id` — farmer, owner ya admin; kisi aur role ko (aur non-public
  listing par) **404**.
- `GET /api/v1/services/mine` aur `GET /api/v1/provider/stats` — provider ke apne
  listings aur dashboard numbers (live, pending listings, capacity, bookings, earnings).
- `POST /api/v1/services` — sirf provider, aur sirf jab registration **approved** ho
  (warna 403). Kind role se aati hai: `storage_provider` → storage,
  `transport_provider` → transport. Har nayi listing `pending` banti hai aur sab admins
  ko notification jati hai. Storage ke liye storageType, availableCapacityKg (default
  total capacity), pricePerKgPerMonth aur supportedCrops lazmi; transport ke liye
  vehicleType, baseFee, pricePerKm, transportTypes aur serviceAreas lazmi (warna 422
  field ke paigham ke saath).
- `PATCH`/`DELETE /api/v1/services/:id` — sirf owner (warna 404). **Har tabdeeli listing ko
  dobara `pending` kar deti hai** aur admin note khali kar deti hai. Khuli booking
  (pending/accepted) ho to delete **409**.
- `POST /api/v1/services/:id/toggle-availability` — sirf approved listing; available ↔
  unavailable. Unavailable service farmer list se ghayab ho jati hai.
- `GET /api/v1/admin/overview` — users, farmers, buyers, providers, admins, suspended,
  published harvests, approved listings, pending registrations/listings/bookings, open
  reports, inquiries aur do values (marketplaceKg, bookingValue).
- `GET /api/v1/admin/users` — filters `role, q, active, registrationStatus, page, pageSize`.
- `PATCH /api/v1/admin/users/:id/active` — suspend/re-activate; **admin account suspend
  nahi ho sakta (409)**. Suspend hote hi us user ka token bhi band ho jata hai.
- `GET /api/v1/admin/registrations` (pending pehle) aur
  `POST /api/v1/admin/registrations/:userId/review` — sirf provider accounts, sirf
  `pending` par (dobara review par 409). Provider ko notification aur activity jati hai.
- `GET /api/v1/admin/service-listings` (filters `status, kind`) aur
  `POST /api/v1/admin/service-listings/:id/review` — `approved`/`rejected` + note, sirf
  `pending` par. Provider ko notification aur activity.

## Bookings aur capacity (Phase 6)

**Cost hamesha server ka:** storage = quantity_kg x price_per_kg_per_month x months;
transport = base_fee + price_per_km x distance_km. Client ka bheja hua `estimatedCost`
strict schema ki wajah se reject hota hai, is liye browser ki value kabhi database mein
nahi jati.

- `GET /api/v1/bookings/estimate` — sirf **farmer**; `serviceId, quantityKg` aur
  (kind ke hisaab se) `durationMonths` ya `distanceKm`. Sirf bookable service par
  jawab deta hai, warna 404.
- `POST /api/v1/bookings` — sirf farmer. Storage par: mahine ≥ 1, crop listing ke
  `service_crops` mein, aur quantity free capacity se kam; transport par: pickup,
  destination, distance aur vehicle capacity. **Aaj ya mustaqil ki date** (Asia/Karachi;
purani date par 422). Wohi pending booking dobara bhejne par **409** (double click se
  bachao). Provider aur farmer dono ko notification, aur activity — usi transaction mein.
- `GET /api/v1/bookings/mine` — farmer ko apni, provider ko apni bookings; `status`
  filter aur pagination. Phone numbers sirf `accepted`/`completed` par milte hain
  (warna null) — plan ki privacy rule.
- `POST /api/v1/bookings/:id/respond` — sirf us service ka provider (warna 404),
  sirf `pending` par (dobara par 409). Reject par note lazmi (422).
- `POST /api/v1/bookings/:id/complete` — sirf `accepted` par; storage capacity wapas.
- `POST /api/v1/bookings/:id/cancel` — sirf farmer, `pending` ya `accepted` par;
  accepted storage booking ki capacity wapas.

**Capacity ka nazuk rule:** accept par ek hi atomic statement chalta hai —
`UPDATE services SET available_capacity_kg = available_capacity_kg - ? WHERE id = ? AND
available_capacity_kg >= ?` — aur agar zero rows badlin to "Not enough free capacity for
this booking any more." (409). Is liye 20 accepts ek saath aayen to bhi capacity manfi
nahi hoti. Wapas dene par `LEAST(capacity_kg, available + quantity)` lagta hai, taake
total capacity se zyada kabhi na ho. Test `tests/bookings.test.js` mein 10 parallel
accepts chala kar yehi cheez sabit ki jati hai.

## Shared logistics, reports aur recommendations (Phase 7)

**Shared logistics** (`/api/v1/shared-logistics`, sirf farmer): plan har request par
database se banta hai — koi cron nahi. Rule wahi hai jo frontend mein tha: published aur
available harvests, ek hi crop, districts ka haversine fasla **70 km ya kam**, alag alag
farmers, kam az kam **2 participants**. Transport woh sab se sasti service jo poora wazan
utha sake (warna sab se bari), storage woh sab se sasta jo crop leta ho aur capacity
rakhta ho. Har farmer ka hissa kg ke tanasub se hota hai.

Farq sirf `planKey` mein hai: pehle key `crop-district-index` thi jo data badalne par badal
jati thi. Ab `sha256(crop + sorted harvest ids)` ka 40-character hissa hai, is liye jab tak
wohi harvests plan mein hain key wohi rehti hai aur `shared_plan_responses` table mein
saved jawab nahi kho jate. `POST /plans/:planKey/respond` par plan ka hissa na hone wala
farmer 403 paye ga, aur accept karne par baqi participants ko notification jati hai.
Suspended farmer ki harvests `visibility.js` ki wajah se plans se khud ghayab ho jati hain.

**Reports** (`POST /api/v1/reports`, koi bhi logged-in user): harvest, service ya user ki
shikayat, wajah kam az kam 10 characters. Report `open` banti hai aur sab active admins ko
notification jati hai. Admin `GET /admin/reports` par list dekhta hai aur
`POST /admin/reports/:id/review` se `resolved` ya `dismissed` karta hai — sirf `open` par,
dobara faisla 409. Reporter ko notification aur activity usi transaction mein jati hai.

**Admin ki baaqi lists:** `GET /admin/harvests` + `POST /admin/harvests/:id/take-down`
(listing draft + wajah, farmer ko khabar), `GET /admin/bookings`, `/admin/inquiries`,
`/admin/shared-logistics`, `/admin/activities`.

**Crop advisor** (`POST /api/v1/recommendations`, sirf farmer): abhi **rule engine** chal
ta hai (frontend ki KNOWLEDGE table ka wahi port, `engine = rules`), aur history
`recommendations` table mein jati hai (`GET /recommendations/mine`). Validation ML ki hard
limits par hai: ph 3–10, temperature −5–50, humidity 0–100, rainfall 0–600, N/P/K 0–300;
soil ke chaar fields ya sab hon ya sab na hon, warna 422. ML service ka client Phase 9 mein
judega; tab tak har jawab `engine.isTrainedModel = false` ke saath aata hai — yani app kabhi
jhoot nahi bolti ke yeh trained model hai.

## Abhi kya nahi hai

- Recommendations abhi rule engine se aati hain; ML client aur `/recommendations/model-info`
  Phase 9 mein hain.
- Plan responses ki koi "book my share" endpoint nahi (frontend mein yeh booking create karta
  tha; ab farmer normal `POST /bookings` se apna hissa book kar sakta hai).
- Purani upload ki hui magar kisi harvest se na juri photos 24 ghante baad saaf karne
  wala script abhi nahi hai (plan mein hai).
- Tests: database wale tests (`seed.test.js`, `auth.test.js`, `harvests.test.js`,
  `inquiries.test.js`, `services.test.js`, `bookings.test.js`) asli MySQL
  test database par chalte hain; database na milne par skip hote hain aur terminal mein
  wajah likhte hain. Development database ko test kabhi nahi chhoota.

## Secrets

`.env` kabhi commit na karein. `JWT_ACCESS_SECRET` aur `JWT_REFRESH_SECRET` kam az kam
32 characters ke hon. Naye secrets banane ke liye:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
