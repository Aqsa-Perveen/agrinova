# AgriNova backend

Yeh AgriNova ka server hai (Stage 2). Frontend abhi waisa hi hai — Phase 8 tak us mein
koi tabdeeli nahi hoti. Abhi **Phase 0 aur Phase 1** mukammal hain: server chalta hai,
`.env` check karta hai, `/api/v1/health` database ki halat batata hai, aur database mein
15 tables, 72 districts, ek admin aur development ka demo data maujood hai.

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
| `npm test` | tests chalata hai; database wala test MySQL ke baghair khud ko skip kar deta hai |

## Structure

```
backend/
  prisma/schema.prisma      database schema (15 tables)
  prisma/migrations/        tayyar migrations (database inhi se banta hai)
  prisma/seed.js            districts + admin + development demo data
  prisma/data/districts.js  72 districts (frontend locations.js se)
  src/config/env.js         .env padhta aur check karta hai (Zod)
  src/db/prisma.js          ek shared Prisma client
  src/middleware/           requestId, error handler, rate limit
  src/lib/                  errors, logger
  src/modules/health/       GET /api/v1/health
  src/app.js                Express app (tests isi ko import karte hain)
  src/server.js             server start + clean shutdown
  tests/                    Vitest + Supertest tests
  openapi.yaml              API contract
```

## Abhi kya nahi hai

- Koi auth/login nahi (Phase 2).
- Koi business endpoint nahi (Phase 3 ke baad). Abhi sirf `/api/v1/health` hai.
- Tests: `tests/seed.test.js` asli test database par chalta hai; database na milne par
  skip hota hai aur terminal mein wajah likhta hai. Development database ko test kabhi
  nahi chhoota.

## Secrets

`.env` kabhi commit na karein. `JWT_ACCESS_SECRET` aur `JWT_REFRESH_SECRET` kam az kam
32 characters ke hon. Naye secrets banane ke liye:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
