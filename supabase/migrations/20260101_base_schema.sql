-- =====================================================================
-- Aroma Affaire: base tables
--
-- The store's tables, as the app uses them. Every statement is
-- "if not exists", so on a database that already has these tables
-- nothing changes; on a new Supabase project this creates them.
-- Runs before every other migration.
-- =====================================================================

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text not null default '',
  category      text not null check (category in ('Men', 'Women', 'Unisex')),
  concentration text check (concentration is null or concentration in ('EDP', 'EDT', 'Parfum')),
  images        text[] not null default '{}',
  "topNotes"    text[] not null default '{}',
  "middleNotes" text[] not null default '{}',
  "baseNotes"   text[] not null default '{}',
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  "productId" uuid not null references public.products (id) on delete cascade,
  size        text not null,
  price       integer not null check (price >= 0),
  stock       integer not null default 0 check (stock >= 0),
  sku         text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.orders (
  id              text primary key,
  user_id         uuid references auth.users (id) on delete set null,
  "customerName"  text not null,
  email           text not null,
  phone           text not null,
  address         text not null,
  city            text not null,
  postal_code     text,
  notes           text,
  "giftWrap"      boolean not null default false,
  "giftMessage"   text,
  subtotal        integer not null,
  delivery_fee    integer not null default 0,
  discount_amount integer not null default 0,
  "totalAmount"   integer not null,
  coupon_code     text,
  payment_method  text not null default 'COD',
  status          text not null default 'pending'
                  check (status in ('pending', 'confirmed_via_call', 'shipped',
                                    'delivered', 'returned', 'cancelled')),
  created_at      timestamptz not null default now()
);

create table if not exists public.order_items (
  id                text primary key default gen_random_uuid()::text,
  "orderId"         text not null references public.orders (id) on delete cascade,
  "productId"       uuid not null references public.products (id),
  "variantId"       uuid not null references public.product_variants (id),
  name              text not null,
  "variantSize"     text not null,
  quantity          integer not null check (quantity > 0),
  price_at_purchase integer not null check (price_at_purchase >= 0)
);

-- Who may use the admin screens. Rows are added with scripts/create-admin.mjs.
create table if not exists public.admins (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null,
  created_at timestamptz not null default now()
);
