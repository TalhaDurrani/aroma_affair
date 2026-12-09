# Design Document — Aroma Affaire Full-App Supabase Integration

## Overview

Aroma Affaire is a luxury fragrance e-commerce store built on **Next.js 15 (App Router)** with **Supabase** (Postgres + Auth) as the backend. The existing codebase has a polished UI with hardcoded in-memory data. This design covers replacing every in-memory data access with Supabase queries and building all unimplemented features end-to-end.

### Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15, App Router, React 19 |
| Backend/DB | Supabase (Postgres + Row Level Security) |
| Auth | Supabase Auth via `@supabase/ssr` |
| Styling | Tailwind CSS + shadcn/ui components |
| Forms | React Hook Form + Zod |
| State | React `useState`/`useEffect` + `localStorage` (cart) |
| Currency | PKR integer — `formatPKR()` utility |
| Payment | Cash on Delivery (COD) only |

### Key Design Decisions

1. **Guest checkout is primary.** No `user_id` is required to place an order. Authentication unlocks profile, wishlist, order history, and admin routes but never gates purchasing.
2. **Flat delivery fee of PKR 200** on every order, no exceptions.
3. **Soft deletes for products** — `is_active = false` instead of row deletion, preserving referential integrity in `order_items`.
4. **Server Components for data fetching** on product listing, product detail, admin pages, and account pages. Client components are used only where interactivity is needed (cart, checkout form, wishlist toggle, admin forms).
5. **Cookie-based session** managed by `@supabase/ssr` and refreshed in Next.js middleware on every request.
6. **The `.env` file uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`** (current name in the repo). The design normalises this to the standard `NEXT_PUBLIC_SUPABASE_ANON_KEY` name; both are referenced in client setup so existing deploys are not broken.

---

## Architecture

### High-Level Flow

```mermaid
graph TD
    Browser -->|HTTP| NextJS[Next.js App Router]
    NextJS -->|middleware| SessionRefresh[Refresh Auth Cookie]
    NextJS -->|Server Components| SupabaseServer[Supabase Server Client]
    NextJS -->|Client Components| SupabaseClient[Supabase Browser Client]
    NextJS -->|API Routes| APIRoutes[/api/*]
    SupabaseServer --> Postgres[(Supabase Postgres)]
    SupabaseClient --> Postgres
    APIRoutes --> Postgres
    NextJS -->|Static| localStorage[(localStorage Cart)]
```

### Request Lifecycle

```mermaid
sequenceDiagram
    participant B as Browser
    participant MW as middleware.ts
    participant SC as Server Component
    participant SS as Supabase Server Client
    participant DB as Postgres

    B->>MW: GET /shop
    MW->>MW: refreshSession(cookies)
    MW->>SC: forward request
    SC->>SS: createServerClient(cookies)
    SS->>DB: SELECT * FROM products WHERE is_active = true
    DB-->>SS: rows
    SS-->>SC: Product[]
    SC-->>B: Rendered HTML
```

### Auth Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant Login as /login page
    participant Auth as Supabase Auth
    participant MW as middleware.ts

    B->>Login: POST email + password
    Login->>Auth: signInWithPassword()
    Auth-->>Login: session token
    Login->>B: Set-Cookie (sb-token)
    B->>MW: next request
    MW->>Auth: refreshSession(cookie)
    Auth-->>MW: valid session
    MW->>B: continue to route
```

---

## Components and Interfaces

### File Structure (new/modified files)

```
src/
├── lib/
│   ├── supabase/
│   │   ├── client.ts          ← browser Supabase client
│   │   ├── server.ts          ← server Supabase client factory
│   │   └── queries/
│   │       ├── products.ts    ← product data access functions
│   │       ├── orders.ts      ← order data access functions
│   │       ├── reviews.ts     ← review data access functions
│   │       ├── wishlist.ts    ← wishlist data access functions
│   │       └── profiles.ts    ← profile + address data access
│   ├── types.ts               ← updated TypeScript types
│   ├── utils.ts               ← formatPKR + existing cn()
│   └── store.ts               ← deprecated (keep for migration period)
├── middleware.ts               ← session refresh middleware
├── app/
│   ├── login/page.tsx
│   ├── register/page.tsx
│   ├── account/
│   │   ├── layout.tsx         ← auth guard for /account/*
│   │   ├── profile/page.tsx
│   │   ├── addresses/page.tsx
│   │   ├── orders/page.tsx
│   │   └── wishlist/page.tsx
│   ├── admin/
│   │   ├── layout.tsx         ← role guard for /admin/*
│   │   ├── page.tsx           ← dashboard (update to Supabase)
│   │   ├── products/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/edit/page.tsx
│   │   ├── orders/
│   │   │   ├── page.tsx
│   │   │   └── [id]/page.tsx
│   │   └── reviews/page.tsx
│   ├── shop/page.tsx          ← convert to Server Component
│   ├── product/[id]/page.tsx  ← convert to Server Component
│   ├── checkout/page.tsx      ← add postal_code, email, coupon
│   └── order-confirmation/[id]/page.tsx ← fetch from Supabase
└── api/
    ├── orders/route.ts         ← POST order creation
    └── coupons/validate/route.ts ← POST coupon lookup
```

### Supabase Client Setup

**`src/lib/supabase/client.ts`** — Browser singleton:
```typescript
import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Support both key names during transition
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl) throw new Error('Missing env: NEXT_PUBLIC_SUPABASE_URL');
if (!supabaseKey) throw new Error('Missing env: NEXT_PUBLIC_SUPABASE_ANON_KEY');

export const supabase = createBrowserClient(supabaseUrl, supabaseKey);
```

**`src/lib/supabase/server.ts`** — Server factory (called inside Server Components and API routes):
```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl) throw new Error('Missing env: NEXT_PUBLIC_SUPABASE_URL');
  if (!supabaseKey) throw new Error('Missing env: NEXT_PUBLIC_SUPABASE_ANON_KEY');

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Component — ignore cookie write errors
        }
      },
    },
  });
}
```

**`src/middleware.ts`** — Session refresh on every request:
```typescript
import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!;

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  // Guard /account routes
  if (!user && request.nextUrl.pathname.startsWith('/account')) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
```

### Currency Utility

Added to `src/lib/utils.ts` alongside the existing `cn()` function:

```typescript
/**
 * Format an integer PKR amount for display.
 * formatPKR(2500) → "PKR 2,500"
 */
export function formatPKR(amount: number): string {
  return `PKR ${amount.toLocaleString('en-PK')}`;
}
```

### Navbar Auth Integration

The `Navbar` component is converted to a Server Component wrapper with a Client Component inner shell. The server wrapper reads the current session and passes `user` as a prop:

```typescript
// src/components/layout/Navbar.tsx — server wrapper reads auth
import { createClient } from '@/lib/supabase/server';

export async function Navbar() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let profile = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('first_name, role')
      .eq('id', user.id)
      .single();
    profile = data;
  }
  return <NavbarClient user={user} profile={profile} />;
}
```

The `NavbarClient` (client component) conditionally renders:
- Unauthenticated: "Sign In" link → `/login`
- Authenticated customer: first name + `/account` link
- Admin role: additional "Admin" link → `/admin`

---

## Data Models

### TypeScript Types (`src/lib/types.ts`)

```typescript
export type Category = 'Men' | 'Women' | 'Unisex';
export type Concentration = 'EDP' | 'EDT' | 'Parfum';
export type OrderStatus =
  | 'pending'
  | 'confirmed_via_call'
  | 'shipped'
  | 'delivered'
  | 'returned'
  | 'cancelled';
export type UserRole = 'customer' | 'manager' | 'superadmin';

// ── Products ──────────────────────────────────────────────────────────────────

export interface ProductVariant {
  id: string;
  productId: string;
  size: string;          // e.g. "30ml", "50ml", "100ml"
  price: number;         // PKR integer
  stock: number;
  sku?: string;
  is_active: boolean;    // NEW
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: Category;
  concentration?: Concentration;   // NEW
  images: string[];
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  is_active: boolean;
  createdAt: string;
  variants: ProductVariant[];
}

// ── Orders ────────────────────────────────────────────────────────────────────

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  name: string;
  variantSize: string;
  quantity: number;
  price_at_purchase: number;  // PKR integer; renamed from price
}

export interface Order {
  id: string;
  user_id?: string | null;      // null for guest orders
  customerName: string;
  email: string;                // NEW (was missing)
  phone: string;
  address: string;
  city: string;
  postal_code?: string;         // NEW
  notes?: string;
  giftWrap: boolean;
  giftMessage?: string;
  subtotal: number;             // NEW
  delivery_fee: number;         // always 200
  discount_amount: number;      // NEW (0 if no coupon)
  totalAmount: number;          // subtotal + delivery_fee - discount_amount
  coupon_code?: string;         // NEW
  payment_method: 'COD';        // always COD
  status: OrderStatus;
  createdAt: string;
  items?: OrderItem[];
}

// ── Auth / Profiles ───────────────────────────────────────────────────────────

export interface Profile {
  id: string;          // matches auth.users.id
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role: UserRole;
  created_at: string;
}

export interface UserAddress {
  id: string;
  user_id: string;
  address_line: string;
  city: string;
  state?: string;
  postal_code?: string;
  country: string;
  is_default: boolean;
  created_at: string;
}

// ── Reviews ───────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;        // 1–5
  comment?: string;
  is_approved: boolean;
  created_at: string;
  // join fields
  profiles?: Pick<Profile, 'first_name'>;
  products?: Pick<Product, 'name'>;
}

// ── Wishlist ──────────────────────────────────────────────────────────────────

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  products?: Product;   // join
}

// ── Coupons ───────────────────────────────────────────────────────────────────

export interface Coupon {
  id: string;
  code: string;
  discount_percentage: number;
  is_active: boolean;
  expires_at?: string | null;
}

// ── Cart (client-side only, not persisted in DB) ──────────────────────────────

export interface CartItem {
  id: string;           // "{productId}-{variantId}"
  productId: string;
  variantId: string;
  name: string;
  size: string;
  price: number;        // PKR
  quantity: number;
  image: string;
}
```

### Database Schema (reference)

```sql
-- profiles (extended auth.users)
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  first_name  text,
  last_name   text,
  phone       text,
  role        text not null default 'customer',
  created_at  timestamptz default now()
);

-- products
create table products (
  id            text primary key,
  name          text not null,
  description   text,
  category      text not null,         -- Men | Women | Unisex
  concentration text,                  -- EDP | EDT | Parfum (NEW)
  images        text[] default '{}',
  "topNotes"    text[] default '{}',
  "middleNotes" text[] default '{}',
  "baseNotes"   text[] default '{}',
  is_active     boolean default true,
  created_at    timestamptz default now()
);

-- product_variants
create table product_variants (
  id          text primary key,
  "productId" text references products(id) on delete cascade,
  size        text not null,
  price       integer not null,
  stock       integer default 0,
  sku         text,
  is_active   boolean default true     -- NEW
);

-- orders
create table orders (
  id              text primary key,
  user_id         uuid references auth.users(id),
  "customerName"  text not null,
  email           text not null,
  phone           text not null,
  address         text not null,
  city            text not null,
  postal_code     text,                -- NEW
  notes           text,
  "giftWrap"      boolean default false,
  "giftMessage"   text,
  subtotal        integer not null,
  delivery_fee    integer default 200,
  discount_amount integer default 0,
  "totalAmount"   integer not null,
  coupon_code     text,
  payment_method  text default 'COD',
  status          text default 'pending',
  created_at      timestamptz default now()
);

-- order_items
create table order_items (
  id                  text primary key,
  "orderId"           text references orders(id) on delete cascade,
  "productId"         text,
  "variantId"         text,
  name                text not null,
  "variantSize"       text not null,
  quantity            integer not null,
  price_at_purchase   integer not null
);

-- coupons
create table coupons (
  id                  text primary key,
  code                text unique not null,
  discount_percentage integer not null,
  is_active           boolean default true,
  expires_at          timestamptz
);

-- reviews
create table reviews (
  id          text primary key,
  product_id  text references products(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete cascade,
  rating      integer not null check (rating between 1 and 5),
  comment     text,
  is_approved boolean default false,
  created_at  timestamptz default now(),
  unique(product_id, user_id)           -- one review per product per user
);

-- wishlists
create table wishlists (
  id         text primary key,
  user_id    uuid references auth.users(id) on delete cascade,
  product_id text references products(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, product_id)           -- no duplicates
);

-- user_addresses
create table user_addresses (
  id           text primary key,
  user_id      uuid references auth.users(id) on delete cascade,
  address_line text not null,
  city         text not null,
  state        text,
  postal_code  text,
  country      text default 'Pakistan',
  is_default   boolean default false,
  created_at   timestamptz default now()
);
```

---

## Data Layer — Query Functions

All data access is centralised in `src/lib/supabase/queries/`. Server Components import these directly. API routes use the server client returned by `createClient()`.

### `products.ts`

```typescript
// Get all active products sorted by created_at DESC
export async function getActiveProducts(supabase: SupabaseClient): Promise<Product[]>

// Get single product with all variants
export async function getProductWithVariants(
  supabase: SupabaseClient,
  id: string
): Promise<Product | null>

// Admin: get all products (active + inactive) with variant count
export async function getAllProductsAdmin(supabase: SupabaseClient): Promise<Product[]>

// Soft delete a product
export async function softDeleteProduct(
  supabase: SupabaseClient,
  id: string
): Promise<void>

// Toggle is_active
export async function setProductActive(
  supabase: SupabaseClient,
  id: string,
  active: boolean
): Promise<void>
```

### `orders.ts`

```typescript
// Create order + order_items + decrement stock (wrapped in Postgres function)
export async function createOrder(
  supabase: SupabaseClient,
  payload: CreateOrderPayload
): Promise<string>  // returns order ID

// Get order by ID (public — no auth check at query level)
export async function getOrderById(
  supabase: SupabaseClient,
  id: string
): Promise<Order | null>

// Admin: paginated order list with optional status filter
export async function getOrdersAdmin(
  supabase: SupabaseClient,
  opts: { status?: OrderStatus; page: number; pageSize: number }
): Promise<{ orders: Order[]; total: number }>

// Admin: update order status
export async function updateOrderStatus(
  supabase: SupabaseClient,
  id: string,
  status: OrderStatus
): Promise<void>

// Customer: orders belonging to current user
export async function getMyOrders(
  supabase: SupabaseClient,
  userId: string
): Promise<Order[]>
```

### `reviews.ts`

```typescript
// Approved reviews for a product
export async function getApprovedReviews(
  supabase: SupabaseClient,
  productId: string
): Promise<Review[]>

// Submit a review (is_approved = false by default)
export async function submitReview(
  supabase: SupabaseClient,
  payload: { product_id: string; user_id: string; rating: number; comment?: string }
): Promise<void>

// Check if user has already reviewed a product
export async function hasUserReviewed(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<boolean>

// Admin: all pending reviews
export async function getPendingReviews(supabase: SupabaseClient): Promise<Review[]>

// Admin: approve / reject
export async function approveReview(supabase: SupabaseClient, id: string): Promise<void>
export async function deleteReview(supabase: SupabaseClient, id: string): Promise<void>
```

### `wishlist.ts`

```typescript
export async function getWishlistProductIds(
  supabase: SupabaseClient,
  userId: string
): Promise<string[]>

export async function getWishlistWithProducts(
  supabase: SupabaseClient,
  userId: string
): Promise<WishlistItem[]>

export async function addToWishlist(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<void>

export async function removeFromWishlist(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<void>
```

### `profiles.ts`

```typescript
export async function getProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<Profile | null>

export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  updates: Partial<Pick<Profile, 'first_name' | 'last_name' | 'phone'>>
): Promise<void>

export async function getAddresses(
  supabase: SupabaseClient,
  userId: string
): Promise<UserAddress[]>

export async function addAddress(
  supabase: SupabaseClient,
  userId: string,
  data: Omit<UserAddress, 'id' | 'user_id' | 'created_at'>
): Promise<void>

export async function setDefaultAddress(
  supabase: SupabaseClient,
  userId: string,
  addressId: string
): Promise<void>

export async function deleteAddress(
  supabase: SupabaseClient,
  addressId: string
): Promise<void>
```

---

## Page-by-Page Design

### Storefront Pages

#### Shop (`/shop`) — Server Component

```
1. createClient() → Supabase server client
2. getActiveProducts(supabase) → Product[] sorted by created_at DESC
3. Render product grid — same visual layout, prices via formatPKR()
4. Wishlist heart icon: client component reads wishlist state from Supabase
   if user is authenticated; otherwise shows empty heart that redirects to /login
5. Category filter + sort handled client-side via React state (no re-fetch)
```

#### Product Detail (`/product/[id]`) — Server Component

```
1. createClient() → server client
2. getProductWithVariants(supabase, id) → Product | null
3. If null → notFound()
4. Active variants only shown in size selector
5. If no active variants → "Out of Stock" badge, hide "Add to Shopping Bag"
6. Reviews section: getApprovedReviews + average rating (approved only)
7. "Write a Review" form shown only if user is authenticated AND has not already reviewed
8. CartItem addition happens client-side via useCart hook
```

#### Checkout (`/checkout`) — Client Component (with server pre-fill)

```
Form fields:
  - customerName (required)
  - email        (required)
  - phone        (required)
  - address      (required)
  - city         (required)
  - postal_code  (optional)
  - notes        (optional)
  - giftWrap     (boolean)
  - giftMessage  (optional, shown if giftWrap = true)

Coupon section:
  - coupon code input + "Apply" button
  - calls POST /api/coupons/validate
  - on success: show discount% and discount amount (formatPKR)
  - on error: show "Invalid or expired coupon code."

Order summary:
  - Item list with formatPKR prices
  - Subtotal
  - Delivery Fee: PKR 200 (always)
  - Discount: −formatPKR(discountAmount) (if coupon applied)
  - Total: subtotal + 200 − discountAmount

Pre-fill logic (Server Component wrapper reads session):
  - Authenticated: pre-fill customerName, email, phone from profile
  - Default address: pre-fill address, city fields

On submit:
  - Zod validation of required fields
  - POST /api/orders with full payload
  - On success: clearCart() + redirect to /order-confirmation/[id]
  - On failure: toast "Failed to place order. Please try again."
```

#### Order Confirmation (`/order-confirmation/[id]`) — Server Component

```
1. createClient()
2. getOrderById(supabase, id) → Order | null
3. If null → display "Order not found"
4. No auth check — accessible to any visitor with the URL
5. Display order details: items, shipping info, totals in PKR
6. Show coupon code + discount if applied
```

### Auth Pages

#### Register (`/register`) — Client Component

```
Fields: email, password, confirmPassword, firstName, lastName, phone
On submit:
  1. supabase.auth.signUp({ email, password })
  2. INSERT profiles(id, email, first_name, last_name, phone, role='customer')
  3. Redirect to homepage
```

#### Login (`/login`) — Client Component

```
Fields: email, password
On submit:
  1. supabase.auth.signInWithPassword({ email, password })
  2. On success: redirect to ?next param or '/'
  3. On error: "Invalid email or password."
```

#### Sign Out — Server Action

```typescript
// src/app/actions/auth.ts
'use server';
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
```

### Account Pages (`/account/*`)

All account pages are Server Components inside `src/app/account/layout.tsx` which reads the session and redirects unauthenticated visitors to `/login?next=/account`.

#### Profile (`/account/profile`)
- Load profile with `getProfile(supabase, user.id)`
- Client form for editing first_name, last_name, phone
- On save: `updateProfile()` → success toast

#### Addresses (`/account/addresses`)
- Load addresses with `getAddresses(supabase, user.id)`
- Add new address form
- Set default: `setDefaultAddress()` — ensures exactly one default
- Delete: `deleteAddress()`

#### Orders (`/account/orders`)
- Load `getMyOrders(supabase, user.id)` sorted by created_at DESC
- Each row links to `/order-confirmation/[id]`
- Clicking an order that doesn't belong to user → 404

#### Wishlist (`/account/wishlist`)
- Load `getWishlistWithProducts(supabase, user.id)`
- Product cards with name, image, starting price (formatPKR), link to product page

### Admin Pages (`/admin/*`)

`src/app/admin/layout.tsx` reads the session profile role. If role is not `superadmin` or `manager`, it returns a 403 response. All admin pages are Server Components.

#### Dashboard (`/admin`)
- `getAllProductsAdmin()` for product count + inventory table
- `getOrdersAdmin({ page: 1, pageSize: 5 })` for recent orders
- Revenue total and order count in PKR via formatPKR

#### Products List (`/admin/products`)
- `getAllProductsAdmin()` — name, category, concentration, variant count, total stock
- Toggle `is_active` inline (Server Action)
- Links to edit + create

#### Product Create (`/admin/products/new`)
- Client form: name, description, category, concentration, image URLs, notes arrays, at least one variant
- On submit: INSERT product + INSERT product_variants
- Redirect to products list

#### Product Edit (`/admin/products/[id]/edit`)
- Pre-populated with existing data
- On submit: UPDATE product + UPSERT variants
- Soft delete button: `softDeleteProduct()` → `is_active = false`

#### Orders List (`/admin/orders`)
- `getOrdersAdmin({ status?, page, pageSize: 25 })`
- Status filter tabs (all, pending, confirmed_via_call, shipped, delivered, returned, cancelled)
- Pagination: 25 per page
- All amounts in formatPKR

#### Order Detail (`/admin/orders/[id]`)
- Full order with items, shipping, coupon/discount info
- Status selector → `updateOrderStatus()`
- Success confirmation on status change

#### Reviews (`/admin/reviews`)
- `getPendingReviews()` — product name, reviewer first name, rating, comment
- Approve → `approveReview()`, remove from list
- Reject → `deleteReview()`, remove from list

### API Routes

#### `POST /api/orders`

```typescript
// Request body:
{
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code?: string;
  notes?: string;
  giftWrap: boolean;
  giftMessage?: string;
  coupon_code?: string;
  items: Array<{
    productId: string;
    variantId: string;
    name: string;
    variantSize: string;
    quantity: number;
    price: number;  // price at time of add-to-cart
  }>;
}

// Logic:
// 1. Validate required fields (Zod schema)
// 2. Calculate subtotal = sum(item.price * item.quantity)
// 3. If coupon_code: validate + calculate discount_amount = floor(subtotal * pct / 100)
// 4. delivery_fee = 200
// 5. totalAmount = subtotal + 200 − discount_amount
// 6. Generate order ID: "ORD-" + nanoid(9)
// 7. INSERT orders row
// 8. INSERT order_items rows (bulk)
// 9. UPDATE product_variants stock (decrement)
//    — done via Supabase RPC or individual updates
// 10. Return { orderId }

// Response:
{ orderId: string }  // 200
{ error: string }    // 400 | 500
```

#### `POST /api/coupons/validate`

```typescript
// Request body:
{ code: string }

// Logic:
// 1. SELECT from coupons WHERE code = :code AND is_active = true
//    AND (expires_at IS NULL OR expires_at > now())
// 2. If found: return coupon data
// 3. If not found: return 404 with error message

// Response (200):
{ code: string; discount_percentage: number }
// Response (404):
{ error: "Invalid or expired coupon code." }
```

---

## RLS Policies Pattern

```sql
-- products: public read of active products
create policy "Public can read active products"
  on products for select
  using (is_active = true);

-- product_variants: public read of active variants
create policy "Public can read active variants"
  on product_variants for select
  using (is_active = true);

-- orders: users can read their own orders; guests access by order ID
create policy "Users read own orders"
  on orders for select
  using (auth.uid() = user_id);

-- order_items: readable by order owner
create policy "Users read own order items"
  on order_items for select
  using (
    exists (
      select 1 from orders o
      where o.id = order_items."orderId"
        and o.user_id = auth.uid()
    )
  );

-- profiles: users manage their own profile
create policy "Users manage own profile"
  on profiles for all
  using (auth.uid() = id);

-- user_addresses: users manage their own addresses
create policy "Users manage own addresses"
  on user_addresses for all
  using (auth.uid() = user_id);

-- reviews: public read approved; authenticated write; admins manage all
create policy "Public read approved reviews"
  on reviews for select
  using (is_approved = true);

create policy "Authenticated users submit reviews"
  on reviews for insert
  with check (auth.uid() = user_id);

-- wishlists: users manage their own wishlist
create policy "Users manage own wishlist"
  on wishlists for all
  using (auth.uid() = user_id);

-- Admin bypass: service role key (used in API routes) bypasses RLS
-- POST /api/orders and POST /api/coupons/validate use the anon key with
-- appropriate policies allowing inserts:

create policy "Anyone can insert orders"
  on orders for insert
  with check (true);

create policy "Anyone can insert order_items"
  on order_items for insert
  with check (true);
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties are derived from the acceptance criteria prework analysis. PBT applies here because the feature contains pure business logic functions (formatting, calculation, filtering, sorting, validation) that are well-suited to universal property testing. The property-based testing library used is **[fast-check](https://fast-check.dev/)**, which integrates with Vitest and Jest.

---

### Property 1: Environment Variable Error Messages Are Descriptive

*For any* subset of required environment variable names (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) that are absent at module initialisation time, the thrown error message SHALL contain the name of each missing variable.

**Validates: Requirements 1.4**

---

### Property 2: Active Product Filter

*For any* list of products with arbitrary `is_active` values, `getActiveProducts()` (or its equivalent filter) SHALL return only and exactly those products where `is_active = true` — no inactive product may appear in the result, and no active product may be missing.

**Validates: Requirements 2.1**

---

### Property 3: Product Sort by Creation Date

*For any* non-empty list of products, the result of sorting by creation date descending SHALL have the property that for every adjacent pair `(a[i], a[i+1])`, `new Date(a[i].createdAt) >= new Date(a[i+1].createdAt)`.

**Validates: Requirements 2.4**

---

### Property 4: Out-of-Stock Detection

*For any* product whose `variants` list contains zero entries where `is_active = true`, the `isOutOfStock(product)` utility SHALL return `true`. *For any* product with at least one active variant, `isOutOfStock(product)` SHALL return `false`.

**Validates: Requirements 2.3**

---

### Property 5: PKR Formatting

*For any* non-negative integer amount, `formatPKR(amount)` SHALL return a string that:
1. Starts with the prefix `"PKR "` (with a trailing space)
2. Contains the numeric value formatted with comma separators consistent with `toLocaleString('en-PK')`
3. Contains no currency symbol other than the `"PKR "` prefix

**Validates: Requirements 2.7, 8.2**

---

### Property 6: Checkout Form Validation

*For any* checkout form submission where at least one of `{customerName, email, phone, address, city}` is an empty string or whitespace-only string, `validateCheckoutForm(data)` SHALL return `{ valid: false }` and identify the offending field(s). *For any* form submission where all five required fields are non-empty after trimming, validation SHALL pass.

**Validates: Requirements 3.2**

---

### Property 7: Order Payload Arithmetic Invariant

*For any* valid order payload with arbitrary `subtotal`, `coupon_discount_percentage` (0–100), and `items`, the computed fields SHALL satisfy:
- `discount_amount === Math.floor(subtotal * discount_percentage / 100)`
- `delivery_fee === 200`
- `totalAmount === subtotal + 200 - discount_amount`

**Validates: Requirements 3.3, 7.6, 8.4, 8.5**

---

### Property 8: Discount Calculation (Pure Function)

*For any* non-negative integer `subtotal` and integer `percentage` in `[0, 100]`, `calculateDiscount(subtotal, percentage)` SHALL return exactly `Math.floor(subtotal * percentage / 100)`. In particular, the result SHALL never exceed `subtotal` and SHALL never be negative.

**Validates: Requirements 7.6**

---

### Property 9: Default Address Exclusivity

*For any* non-empty list of addresses belonging to a single user, after calling `setDefaultAddress(userId, targetId)`, exactly one address in the resulting list SHALL have `is_default = true`, and it SHALL be the address with `id === targetId`. All other addresses SHALL have `is_default = false`.

**Validates: Requirements 11.5**

---

### Property 10: Average Rating Uses Approved Reviews Only

*For any* list of reviews with arbitrary `is_approved` values and ratings, `calculateAverageRating(reviews)` SHALL return the arithmetic mean of `rating` for only those reviews where `is_approved = true`. If no reviews are approved, the function SHALL return `null` (or `0`). Unapproved reviews SHALL have no effect on the computed average.

**Validates: Requirements 9.6**

---

### Property 11: New User Profile Role

*For any* valid sign-up payload (arbitrary email, first name, last name, phone), `buildProfilePayload(signUpData)` SHALL produce an object where `role === 'customer'`. The role field SHALL never be any other value regardless of the input data.

**Validates: Requirements 4.3**

---

### Property 12: Soft Delete Produces Inactive Product

*For any* product ID, `buildSoftDeletePayload(id)` SHALL produce a patch object where `is_active === false`. The patch SHALL not set any other field beyond `is_active`.

**Validates: Requirements 5.6**

---

## Error Handling

| Scenario | Handling |
|---|---|
| Supabase env vars missing | Throw descriptive error at module load time identifying the missing variable |
| Product fetch error | Display user-facing "Unable to load products. Please try again." message; log error to console |
| Order insert failure | Toast "Failed to place order. Please try again." — cart is NOT cleared |
| Coupon not found / expired | Inline message "Invalid or expired coupon code." — form remains usable |
| Login with wrong credentials | Inline message "Invalid email or password." |
| Accessing /account unauthenticated | Middleware redirect to `/login?next=[current-path]` |
| Accessing /admin without role | `layout.tsx` returns HTTP 403 response |
| Accessing order that doesn't belong to user | `getMyOrders` scope + 404 if not in result |
| Product variant out of stock | "Out of Stock" badge + hidden add-to-bag button |
| Review already submitted | Hide form, show "You have already reviewed this product." |
| Supabase RPC/transaction failure | API route returns 500; frontend shows generic error toast |

---

## Testing Strategy

### Dual Testing Approach

Unit tests cover specific examples, edge cases, and error paths. Property-based tests verify universal business logic across all valid inputs. Together they provide comprehensive coverage without redundancy.

### Property-Based Testing

Library: **fast-check** (`npm install -D fast-check`)

Each property test uses `fc.assert(fc.property(...))` with a minimum of **100 runs**. Tests are tagged with:

```
// Feature: aroma-affaire-full-app, Property N: <property text>
```

**Properties to implement as PBT:**

| Property | Function Under Test | Generators |
|---|---|---|
| 1 | `initSupabaseClient(env)` | `fc.subarray(['URL', 'KEY'])` |
| 2 | `filterActiveProducts(products)` | `fc.array(fc.record({ is_active: fc.boolean(), ... }))` |
| 3 | `sortByCreatedAtDesc(products)` | `fc.array(fc.record({ createdAt: fc.date() }))` |
| 4 | `isOutOfStock(product)` | `fc.record({ variants: fc.array(fc.record({ is_active: fc.boolean() })) })` |
| 5 | `formatPKR(amount)` | `fc.integer({ min: 0, max: 10_000_000 })` |
| 6 | `validateCheckoutForm(data)` | `fc.record({ customerName: fc.string(), email: fc.string(), ... })` |
| 7 | `buildOrderPayload(cart, coupon)` | `fc.array(cartItem)`, `fc.option(coupon)` |
| 8 | `calculateDiscount(subtotal, pct)` | `fc.integer({ min: 0 })`, `fc.integer({ min: 0, max: 100 })` |
| 9 | `setDefaultAddress(addresses, id)` | `fc.array(address, { minLength: 1 })` + `fc.integer` index |
| 10 | `calculateAverageRating(reviews)` | `fc.array(fc.record({ is_approved: fc.boolean(), rating: fc.integer({ min:1, max:5 }) }))` |
| 11 | `buildProfilePayload(signUpData)` | `fc.record({ email: fc.emailAddress(), first_name: fc.string(), ... })` |
| 12 | `buildSoftDeletePayload(id)` | `fc.string()` |

### Unit Tests

- Checkout form: test each individual required field missing
- Coupon: valid coupon found, expired coupon rejected, inactive coupon rejected
- Order confirmation: order not found returns "Order not found" state
- Auth: redirect to `/login?next=...` when unauthenticated on /account
- Admin: 403 response for non-admin role
- Navbar: shows "Sign In" when no session, first name when authenticated

### Integration Tests

These are tested with 1–3 representative examples, not property-based:

- `POST /api/orders` end-to-end with mocked Supabase client
- `POST /api/coupons/validate` with active coupon, expired coupon, and unknown code
- Middleware session refresh cookie is set on response
- Admin layout returns 403 for `role = 'customer'`

### Test Configuration

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

```typescript
// Run property tests:
// npx vitest --run src/lib/__tests__/properties.test.ts
```
