# Aroma Affaire

Online store for luxury fragrances. Cash on delivery, prices in PKR.

Built with Next.js 15 (App Router), React 19, Tailwind CSS and Supabase (Postgres + Auth).

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` with your Supabase project's values:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
   # Only for scripts/add-admin.mjs. Never commit it, never expose it to the browser.
   SUPABASE_SERVICE_ROLE_KEY=<service role key>
   ```

3. Apply the database migrations in `supabase/migrations/`, oldest first, in the Supabase SQL editor:

   1. `20260616_atomic_orders_and_indexes.sql`
   2. `20261209_secure_orders_and_rls.sql`
   3. `20261210_settings_coupons_stock.sql`

   Then open Admin > Fees & Coupons and check the delivery and gift-wrap fees.

4. Make your account an admin:

   ```bash
   npm run admin:add -- <auth-user-id> [username]
   ```

5. Run it:

   ```bash
   npm run dev
   ```

## Where things are

| Path | What |
|---|---|
| `/shop`, `/product/[id]`, `/cart`, `/checkout` | Storefront |
| `/track-order`, `/order-confirmation/[id]` | Order lookup by tracking ID |
| `/atelier-entry-gate` | Admin sign-in |
| `/admin` | Dashboard, products, orders, fees and coupons |
| `src/app/api/` | API routes |
| `src/lib/supabase/` | Supabase clients and queries |
| `supabase/migrations/` | Database functions, row-level security, settings |
| `scripts/add-admin.mjs` | Grants admin to a user (needs the service-role key) |
| `docs/blueprint.md` | Original product and style brief |
| `docs/spec/` | Requirements, design and task plan for the full app |

## Prices and fees

Nothing is priced in code. The admin sets:

- **Product prices and stock** per size, in Admin > Products.
- **Delivery fee, free-delivery threshold, gift-wrap fee** and the **daily order limit per phone number** in Admin > Fees & Coupons (`store_settings` table).
- **Coupons** (percentage off the items' subtotal) in the same page.

The order total is always calculated by the database function `create_order_with_stock`. The checkout page shows the same calculation (`src/lib/pricing.ts`) for display only.

## Security model

- Every table has row-level security. The public can read live products and store settings; customers can read their own orders; admins (rows in `admins`) can do everything.
- Orders are only created through `create_order_with_stock`, which prices them from the database.
- Guests look up orders through `get_order_tracking`, which leaves out address, email, phone and notes.
- Admin API routes check `requireAdmin()`; admin pages are also checked in `src/app/admin/layout.tsx`.

## Scripts

| Command | What |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (fails on type or lint errors) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run admin:add` | Grant admin to an existing user |

## Status

Working: storefront, cart, guest checkout (cash on delivery), order tracking, admin dashboard, product and order management, store fees and coupons.

Not built yet (see `docs/spec/tasks.md`; its checkboxes predate this work):

- Customer accounts: sign-up, sign-in, profile, saved addresses, order history
- Wishlist screens (queries exist in `src/lib/supabase/queries/wishlist.ts`)
- Product reviews and admin review moderation
- Automated tests
