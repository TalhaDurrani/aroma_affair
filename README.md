# Aroma Affaire

Online store for luxury fragrances. Cash on delivery, prices in PKR.

Built with Next.js 15 (App Router), React 19, Tailwind CSS and Supabase (Postgres + Auth).

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill it in. `ADMIN_LOGIN_PATH` is the secret address of the admin sign-in page; pick something long and random, like `/studio-` followed by 24 random letters.

3. Set up the database. This applies every migration in `supabase/migrations/`, oldest first, in one transaction:

   ```bash
   npm run db:setup
   ```

   To start from an empty store instead, deleting every product, order, coupon and user (this cannot be undone):

   ```bash
   npm run db:setup -- --wipe --yes
   ```

4. Create the admin account. It prints the email, a new random password and the sign-in address once:

   ```bash
   npm run admin:create -- you@example.com
   ```

   Run it again with the same email to reset the password.

5. Run it:

   ```bash
   npm run dev
   ```

## How customers order

No account is needed. At checkout the shopper gives their name, phone and address and pays cash on delivery. Each order gets a tracking code such as `ORD-7KQ2MX9PHT`, shown on the confirmation page. Anyone with the code can paste it into **Track Order** to see the order status. The tracking view leaves out the address, phone, email and notes.

## Admin access

The admin screens are hidden:

- The sign-in page only opens at the secret `ADMIN_LOGIN_PATH`. Its real route answers "page not found".
- `/admin` and all admin APIs answer "page not found" to anyone who isn't a signed-in admin. Nothing on the site links to them.
- A failed sign-in always says "Invalid email or password", whether or not the email exists.

To move the sign-in page, change `ADMIN_LOGIN_PATH` and restart or redeploy.

## Where things are

| Path | What |
|---|---|
| `/shop`, `/product/[id]`, `/cart`, `/checkout` | Storefront |
| `/track-order`, `/order-confirmation/[id]` | Order lookup by tracking ID |
| `/contact`, `/shipping-returns`, `/privacy` | Support and store policies |
| `ADMIN_LOGIN_PATH` (secret) | Admin sign-in |
| `/admin` | Dashboard, products, orders, fees and coupons |
| `src/app/api/` | API routes |
| `src/lib/supabase/` | Supabase clients and queries |
| `supabase/migrations/` | Database functions, row-level security, settings |
| `scripts/` | Database setup and admin creation |
| `docs/blueprint.md` | Original product and style brief |
| `docs/spec/` | Requirements, design and task plan for the full app |

## Prices and fees

Nothing is priced in code. The admin sets:

- **Product prices and stock** per size, in Admin > Products.
- **Delivery fee, free-delivery threshold, gift-wrap fee** and the **daily order limit per phone number** in Admin > Fees & Coupons (`store_settings` table).
- **Coupons** (percentage off the items' subtotal) in the same page.

The order total is always calculated by the database function `create_order_with_stock`. The checkout page shows the same calculation (`src/lib/pricing.ts`) for display only.

## Customer support and receipts

- Set `SUPPORT_EMAIL`, `SUPPORT_PHONE` and `SUPPORT_WHATSAPP` to your business contact details. The contact page shows the sample details as placeholders until configured. Set `NEXT_PUBLIC_DELIVERY_ESTIMATE` once you have a delivery window you can publish.
- Set `NEXT_PUBLIC_SITE_URL` to the public store domain for search, link previews and email receipts.
- For email receipts, [verify a sending domain in Resend](https://resend.com/docs/dashboard/domains/introduction), then set server-only `RESEND_API_KEY` and `ORDER_RECEIPT_FROM` (for example, `Aroma Affaire <orders@yourdomain.com>`). Optionally set `ORDER_RECEIPT_REPLY_TO` to your support inbox. Use the sender domain's email settings to keep open and click tracking off for transactional receipts.
- The store schedules an email after the order is saved. Customers can still view their receipt and copy the tracking code immediately. In Admin → Orders, open an order and choose **Send receipt email** to retry delivery. The email service deduplicates identical receipt requests for the same order for 24 hours.

## Store analytics

Apply `supabase/migrations/20261214_store_analytics.sql` before deploying the analytics update. Open **Admin → Analytics** to see the last 30 days of visits, page views, shop and product clicks, adds to bag, checkout visits, and placed orders.

Traffic counts are estimated from browser sessions. Analytics stores event names and supported campaign tags, without customer contact details or tracking codes.

## Cash reconciliation

Apply `supabase/migrations/20261216_cash_reconciliation.sql` before deploying the order management update. Open an order under **Admin → Orders** to record cash received for a delivered order or undo an entry. The dashboard shows cash received and the amount still unrecorded for delivered orders. Use **Export cash CSV** on the Orders page to reconcile those amounts offline.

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
| `npm run db:setup` | Apply migrations (`-- --wipe --yes` to empty the store first) |
| `npm run admin:create` | Create the admin account or reset its password |

## Status

Working: storefront, cart, guest checkout (cash on delivery), order tracking, admin dashboard, product and order management, store fees and coupons.

Not built yet (see `docs/spec/tasks.md`; its checkboxes predate this work):

- Automated tests

Left out on purpose: customer accounts, wishlists and reviews. Customers order as guests and track with their code.
