# Restaurant Management & Online Ordering System

A full-stack system for **one restaurant**: a public website and menu, online ordering
(pickup or delivery), Cash and manual GCash payments, table reservations, a live staff
board, and an owner dashboard with sales reports.

**Stack:** React 18 · Vite · TypeScript · React Router · TanStack Query · React Hook Form + Zod · Lucide ·
Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) · Vercel.

There is no separate Express server. Business rules live in PostgreSQL (RLS + `SECURITY DEFINER`
functions with fixed `search_path`) and four Deno Edge Functions.

---

## 1. Project structure

```
src/
  App.tsx                 routes (lazy-loaded) + role guards
  main.tsx                providers
  styles.css              design tokens + all styles
  lib/                    supabase client, query client
  types/database.ts       row types
  services/               all data access (menu, cart, orders, payments, reservations, admin…)
  hooks/                  useSettings, useCart, useRealtimeInvalidate
  features/
    auth/                 AuthProvider, RequireRole, zod schemas
    orders/ payments/ staff/ admin/ notifications/
  components/
    common/ forms/ menu/ navigation/
  layouts/                PublicLayout, CustomerLayout, StaffLayout, AdminLayout (+ DashboardShell)
  pages/
    public/   Home, Menu, Product, About, Contact, Login, Register, ForgotPassword, ResetPassword
    customer/ Account, Cart, Checkout, Orders, OrderDetail, Reservations, NewReservation, Profile
    staff/    StaffHome, StaffOrders, StaffOrderDetail, StaffReservations, StaffTables, StaffPayments
    admin/    AdminDashboard, AdminMenu, AdminCategories, AdminInventory, AdminTables,
              AdminStaff, AdminReports, AdminSettings
supabase/
  migrations/             0001 schema · 0002 helpers/triggers · 0003 grants+RLS · 0004 RPCs · 0005 storage+realtime
  functions/              place-order, invite-staff, verify-payment, update-order-status (+ _shared)
  seed.sql                development data only
  tests/                  local Supabase stub + authorization matrix
  config.toml
scripts/test-db.sh        runs migrations + authorization tests on local Postgres
docs/AUTHORIZATION_MATRIX.md
```

## 2. Database migration

**Option A — Supabase CLI (recommended)**

```bash
npm i -g supabase            # or: brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push             # applies supabase/migrations in order
```

**Option B — SQL editor:** paste each file in `supabase/migrations/` in filename order.

Seed data (`supabase/seed.sql`) is **for development only**. Run it on a dev project
(`supabase db reset` does it locally) — not on production.

> Important: keep the `private` schema **out** of *Project Settings → API → Exposed schemas*.

## 3. Supabase environment

Frontend (`.env.local`, and Vercel → Settings → Environment Variables):

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable / anon key>
```

The service-role key is **never** used in the browser. Edge Functions receive
`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` automatically.
Set two extra secrets:

```bash
supabase secrets set SITE_URL=https://your-site.vercel.app ALLOWED_ORIGIN=https://your-site.vercel.app
```

Auth settings (Dashboard → Authentication → URL Configuration): set **Site URL** to your
site and add `https://your-site/reset-password` to **Redirect URLs** (used by password
reset and staff invitations).

## 4. Admin bootstrap

Public sign-up only ever creates **customers**. To create the owner account once:

1. Register normally on `/register` with the owner's email and confirm it.
2. In the Supabase **SQL editor** (runs as `postgres`):
   ```sql
   select private.bootstrap_admin('owner@example.com');
   ```
   It refuses to run if an admin already exists, and API roles cannot execute it.

Staff are then added from **Admin → Staff → Invite** (Edge Function `invite-staff`).

## 5. Edge Functions

```bash
supabase functions deploy place-order
supabase functions deploy update-order-status
supabase functions deploy verify-payment
supabase functions deploy invite-staff
```

All four verify the caller's JWT. Order, payment and status functions call
database RPCs **as the caller**, so RLS and role checks still apply; only
`invite-staff` uses the service-role key (after confirming the caller is an active admin).

## 6. Local development

```bash
npm install
cp .env.example .env.local      # fill in your project URL + publishable key
npm run dev                     # http://localhost:5173
npm test                        # unit tests (vitest)
npm run test:db                 # migrations + 64 authorization tests on local Postgres
npm run build                   # type-check + production build
```

Full local stack instead of a cloud project: `supabase start && supabase db reset`,
then use the printed API URL and anon key.

## 7. Testing results

| Suite | Result |
|---|---|
| Database authorization matrix (`npm run test:db`, PostgreSQL 16) | **64 / 64 passed** — see `docs/AUTHORIZATION_MATRIX.md` |
| Concurrency: 5 simultaneous checkouts with one idempotency key | 1 order created, stock decremented once |
| Concurrency: overlapping table bookings | Blocked by exclusion constraint |
| Unit tests (order flow, registration schema) | 7 / 7 passed |
| Time-zone helpers (open/closed status, Manila date → ISO) | Checked manually |
| Frontend bundle (esbuild, all 40+ modules resolve) | Passed |

## 8. Production build

`npm run build` (tsc + vite) must be run after `npm install`. It was **not** run in the
authoring environment because package downloads were blocked there; the code was
bundle-checked with esbuild instead. Run it once locally or let Vercel run it.

## 9. Deploying to Vercel

Import the GitHub repo in Vercel → Framework **Vite** → add the two `VITE_` variables →
Deploy. `vercel.json` handles SPA routing and basic security headers.

## 10. Known limitations

- **GCash is manual verification**, not a payment gateway. Staff compare the reference and
  receipt with the restaurant's GCash account before marking it paid.
- No discount / promo-code engine yet (`discount` is always 0, kept for future use).
- `package-lock.json` is not committed yet: run `npm install` once and commit the lockfile
  it creates (versions in `package.json` are pinned).
- Edge Functions were not executed locally (no Deno runtime in the authoring environment);
  the SQL they call is fully tested.
- Seed photos are royalty-free Unsplash images loaded by URL; replace them by uploading your
  own photos in Admin → Menu items.
