# Aroma Affaire: handoff for coding agents

Codex reads this file automatically. It covers where the project stands,
how it is put together, and the rules that keep it safe. Read
`docs/DESIGN-PHILOSOPHY.md` before changing anything visual.

## What it is

An online perfume store for Pakistan. Prices are in PKR, payment is cash on
delivery, and shoppers order as guests and get a tracking code (`ORD-…`).
The owner runs the store from a hidden admin.

- Live site: https://aroma-affair.vercel.app (Vercel deploys every push to `main`)
- Repository: https://github.com/TalhaDurrani/aroma_affair
- Branches: work happens on `fix/critical-security`, and `main` is
  fast-forwarded to match it (`git branch -f main fix/critical-security`,
  then push both). The old `dev` branch is unused; leave it alone.

## Stack

- Next.js 15.5 (App Router), React 19, TypeScript, Tailwind 3 using HSL CSS-variable tokens
- shadcn/ui on Radix (Dialog, Sheet, Select, Toast), plus lucide-react icons
- Supabase: Postgres with row-level security, Auth (admin only) and Storage
  (product photos)

```bash
npm run dev          # local dev server
npm run typecheck    # tsc --noEmit
npm run lint         # next lint
npm run build        # production build; stop the dev server first, it shares .next
```

There are no automated tests. Before every commit, run the type check, lint
and build, and check the change in a browser.

## Environment

Variable names only; the values live in `.env` (never commit it) and in
Vercel. Use `.env.example` as the template.

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `…_PUBLISHABLE_KEY`) | Browser/server client with the public key |
| `ADMIN_LOGIN_PATH` | Secret address of the admin sign-in page; must be long and random |
| `SUPABASE_SERVICE_ROLE_KEY` | Only for `scripts/create-admin.mjs` |
| `SUPABASE_DB_URL` | Only for `scripts/db-setup.mjs` |

Never print, log or commit any of these values, and never put the real
`ADMIN_LOGIN_PATH` value in code, docs or commit messages.

## Layout

```
src/app/                     pages (store, admin, API routes)
  page.tsx, shop/, product/[id]/, cart/, checkout/,
  order-confirmation/[id]/, track-order/, about/
  admin/                     overview, orders, products, settings (all behind admin check)
  atelier-entry-gate/        admin sign-in page (served only at ADMIN_LOGIN_PATH)
  api/                       orders, products, settings, coupons, admin/*
  template.tsx               page-entry animation (admin has its own template.tsx)
src/components/
  layout/                    Navbar (phone bottom nav with water-drop indicator), Footer
  admin/                     AdminShell (left capsule nav), ImageUploader (+ SizePhoto), status
  motion/                    LiquidIndicator, RevealObserver (scroll reveals)
  product/ProductCard.tsx, order/OrderTotals.tsx
  ui/                        shadcn pieces + glass-select.tsx (use this for every dropdown)
src/lib/
  supabase/                  clients, auth (requireAdmin), queries/*
  pricing.ts                 buyableVariants, priceRange
  product-display.ts         formatSize ("50" → "50 ml"), CONCENTRATION_INFO, variantImage
  image-hosts.ts             allowed image hosts (feeds next/image and the CSP)
  rate-limit.ts              in-memory per-IP limiter
src/middleware.ts            hides admin (404) and serves the secret sign-in path
supabase/migrations/         SQL migrations, applied in name order
scripts/                     db-setup.mjs, create-admin.mjs
brand/logo/                  logo files; docs/DESIGN-PHILOSOPHY.md explains the look
```

## Rules that keep it safe (do not weaken)

1. **Prices are decided only in the database.** Checkout sends variant IDs
   and quantities only. `create_order_with_stock` (Postgres, security
   definer) checks the input, locks rows, checks stock, applies coupons,
   delivery and gift-wrap fees from `store_settings`, writes the order and
   decrements stock in one transaction. Never take a price or total from
   the client.
2. **The admin is invisible.** `/admin/**` and admin APIs answer 404 to
   anyone who isn't a signed-in admin (middleware, plus `src/app/admin/layout.tsx`,
   plus `requireAdmin()` in every admin API). Don't add redirects to the
   sign-in page or links to it.
3. **Row-level security is on for every table.** Admin rights come from
   `public.is_admin()` (a row in `public.admins`). The public can read
   live products and use only the RPCs `create_order_with_stock`,
   `get_order_tracking` and `validate_coupon`.
4. **Errors shown to shoppers:** only `raise exception` messages
   (Postgres code `P0001`) are passed through; anything else becomes a
   generic message and is logged on the server (`console.error`, visible
   in Vercel logs).
5. **Security headers and CSP** are set in `next.config.ts`. A new image
   host must be added to `src/lib/image-hosts.ts`, or images break.

## Database: read this before writing SQL

- **The live database is not the migrations.** It existed before the
  migration files, and some of its schema differs from
  `20260101_base_schema.sql`. Known differences: there is a
  `public.profiles` table, and `orders.user_id` references `profiles`, not
  `auth.users`. The admin account has no profile row. Don't assume a
  column or constraint exists because a migration file says so.
- Migrations are applied **by hand** in the Supabase SQL Editor by the
  owner, in name order. They must be safe to run again (`if not exists`,
  `create or replace`, `drop policy if exists`) and wrapped in
  `begin; … commit;`. All of them up to `20261213` are applied on live.
- Order matters when deploying: **run a migration before pushing code that
  needs it**, or the live shop breaks (pushing to `main` deploys at once).
- To see a real database error safely, call the function inside
  `begin; … rollback;` and use `set local role anon;` (or `authenticated`
  with `request.jwt.claims` set) to act like the website.
- Key objects:
  - `products`: has `sold_out`, the admin's switch that keeps a product visible but not orderable
  - `product_variants`: `size`, `price`, `stock`, `is_active`, and `image_url` for an optional photo per size
  - `orders` / `order_items`: `orders_restock` trigger puts stock back on cancel or return
  - `store_settings` (single row): delivery fee (default 0), free-delivery threshold, gift-wrap fee, per-phone daily order limit
  - `coupons`, `admins`
  - Storage bucket `product-images`: public read; only admins can write

## Features in place

- **Store:** home, shop (filters and sort), product page (fits one screen on
  laptops; switches to the chosen size's photo), bag, checkout (guest,
  COD, gift wrap and message, coupon), order confirmation with tracking
  code, order tracking, about.
- **Admin:** overview, orders (status filters, drawer, one-tap next status,
  call and email buttons), products (search and filters, stock bars,
  Sold-out switch, editor with photo upload, tag-style notes, and sizes
  with price, stock and their own photo), fees and coupons.
- **Photos** are resized to 2000 px and compressed to WebP in the browser
  (`ImageUploader.tsx`), then uploaded straight to Storage. Up to 10 per
  product.
- **Sizes** are stored as typed ("50 ml"); always show them through
  `formatSize`. Never show stock counts to shoppers.

## Design

"Velvet and glass": cream `#F7F4F1`, ink `#1B1214`, velvet `#651A2B`,
velvet-deep `#33101A`, plus blush and rose. Reuse the shared classes in
`globals.css`:
- surfaces: `card-soft`, `glass`, `glass-light`, `glass-velvet`, `glass-menu`
- buttons: `btn`, `btn-dark`, `btn-white`, `btn-outline`, `btn-sm`, `icon-btn`
- form and filter controls: `chip` (active via `aria-pressed`), `input-soft`
- type: `t-display`, `t-h1`, `t-h2`, `t-label`, `t-script`

Use `GlassSelect` for every dropdown. Motion uses `data-reveal` and
`data-stagger` for scroll reveals, `lift` for hover and `LiquidIndicator`
for the water-drop navigation. Everything must respect
`prefers-reduced-motion` (see the block at the end of `globals.css`).

## Known gaps and good next tasks

- `npm audit` reports 2 issues in PostCSS bundled inside Next (build time
  only). Fixing them needs Next 16, a breaking upgrade that should get its
  own branch.
- The rate limiter is in memory, so each Vercel instance counts on its own.
  The real cap is the per-phone daily limit in the database. A shared
  store (for example Upstash) would make the limiter exact.
- No automated tests. The highest-value first ones would cover
  `create_order_with_stock` (prices, stock, sold out, coupons) and
  `parseProductInput`.
- `AUDIT-AromaAffair.md` is a local, uncommitted security audit; keep it
  out of commits.
- Secrets that were once kept in a local deployment notes file should be
  rotated (Supabase service-role key and database password) if that has
  not been done.

## Testing the admin locally without signing in

Signing in needs the owner's password, which agents must not use. To check
admin screens visually, add a temporary bypass on the first line of
`middleware()` and of the admin layout:

```ts
if (process.env.DESIGN_PREVIEW === '1' && process.env.NODE_ENV === 'development') return NextResponse.next(); // TEMP-PREVIEW
```

Run `DESIGN_PREVIEW=1 npx next dev -p 3123`, then mock `fetch` for
`/api/admin/*` in the browser with sample data. **Always remove both
lines before committing.** Check with `grep -rn TEMP-PREVIEW src` (it
must find nothing).

## Working agreements with the owner

- Ask before pushing: every push to `main` goes live.
- Give database changes to the owner as a migration file to run; don't
  connect to the live database with stored credentials.
- Don't read or print `.env` values, and keep personal data (emails,
  phone numbers) out of commits, URLs and outside services.
- Explain changes in plain language; the owner is not a developer.
