# AgriNova backend

Yeh AgriNova ka server hai (Stage 2). Frontend abhi waisa hi hai — Phase 8 tak us mein
koi tabdeeli nahi hoti. Abhi **Phase 0** mukammal hai: server chalta hai, `.env` check
karta hai, aur `/api/v1/health` database ki halat batata hai.

## Pehli baar chalane ke liye (PowerShell, is folder mein)

```powershell
npm install                 # libraries install karta hai (ek dafa)
copy .env.example .env      # .env banata hai; ab is mein asli password aur secrets likhein
npm run check:env           # .env check karta hai, server start kiye baghair
npx prisma generate         # Prisma client banata hai
npx prisma migrate dev      # database se jurta hai (tables Phase 1 mein aayengi)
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

## Commands ka matlab

| Command | Kya karta hai |
|---|---|
| `npm install` | `package.json` mein likhi libraries ko `node_modules` mein laata hai |
| `copy .env.example .env` | settings ki nakal banata hai; `.env` git mein nahi jata |
| `npm run check:env` | `.env` ki values check karta hai aur ghalat ho to saaf batata hai |
| `npx prisma generate` | Prisma ka client code banata hai (schema se) |
| `npx prisma migrate dev` | database se jurta hai aur migrations lagata hai (shadow database ki ijazat chahiye, upar dekhen) |
| `npm run dev` | server chalata hai aur file badalne par khud restart karta hai |
| `npm test` | tests chalata hai (MySQL ki zaroorat nahi) |

## Structure

```
backend/
  prisma/schema.prisma      database schema (tables Phase 1 mein)
  prisma/seed.js            seed script (abhi sirf connection check)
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

- Koi table nahi (Phase 1).
- Koi auth/login nahi (Phase 2).
- Koi business endpoint nahi (Phase 3 ke baad).

## Secrets

`.env` kabhi commit na karein. `JWT_ACCESS_SECRET` aur `JWT_REFRESH_SECRET` kam az kam
32 characters ke hon. Naye secrets banane ke liye:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
