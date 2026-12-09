-- =====================================================================
-- Aroma Affaire: admin-editable fees, coupons, order limits, restocking
-- and safe variant saving.
--
-- Apply AFTER 20261209_secure_orders_and_rls.sql, in the Supabase SQL
-- editor. It runs in one transaction: if anything fails, nothing changes.
--
-- After this migration no price or fee lives in code:
--   * store_settings (one row) holds delivery fee, free-delivery
--     threshold, gift-wrap fee and the per-phone daily order limit.
--     Admins edit it from /admin/settings.
--   * coupons hold discount codes. Admins manage them from /admin/settings.
--   * Product prices live on product_variants, as before.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Store settings (single row)
-- ---------------------------------------------------------------------
create table if not exists public.store_settings (
  id                           smallint primary key default 1 check (id = 1),
  delivery_fee                 integer not null default 200 check (delivery_fee >= 0),
  free_delivery_threshold      integer check (free_delivery_threshold is null or free_delivery_threshold >= 0),
  gift_wrap_fee                integer not null default 10 check (gift_wrap_fee >= 0),
  max_orders_per_phone_per_day integer not null default 5 check (max_orders_per_phone_per_day >= 1),
  updated_at                   timestamptz not null default now()
);

insert into public.store_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. Coupons
-- ---------------------------------------------------------------------
create table if not exists public.coupons (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique,
  discount_percentage integer not null check (discount_percentage between 1 and 100),
  is_active           boolean not null default true,
  expires_at          timestamptz,
  created_at          timestamptz not null default now()
);

create unique index if not exists idx_coupons_code_upper on public.coupons (upper(code));

-- ---------------------------------------------------------------------
-- 3. Orders remember the gift-wrap fee they were charged
-- ---------------------------------------------------------------------
alter table public.orders add column if not exists gift_wrap_fee integer not null default 0;

-- Back-fill older gift-wrapped orders from their totals.
update public.orders
   set gift_wrap_fee = greatest(0, "totalAmount" - subtotal - delivery_fee + discount_amount)
 where "giftWrap" and gift_wrap_fee = 0;

-- ---------------------------------------------------------------------
-- 4. RLS for the new tables
-- ---------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public' and tablename in ('store_settings', 'coupons')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

alter table public.store_settings enable row level security;
create policy store_settings_public_read on public.store_settings
  for select to anon, authenticated
  using (true);
create policy store_settings_admin_update on public.store_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Coupons are not readable by the public: codes are checked one at a
-- time through validate_coupon().
alter table public.coupons enable row level security;
create policy coupons_admin_all on public.coupons
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Coupon check for the checkout page
-- ---------------------------------------------------------------------
create or replace function public.validate_coupon(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('code', c.code, 'discount_percentage', c.discount_percentage)
  from public.coupons c
  where upper(c.code) = upper(btrim(p_code))
    and c.is_active
    and (c.expires_at is null or c.expires_at > now())
  limit 1;
$$;

revoke all on function public.validate_coupon(text) from public;
grant execute on function public.validate_coupon(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Order creation: fees and coupon from the database, per-phone limit
--    (same signature as 20261209, so this replaces it in place)
-- ---------------------------------------------------------------------
create or replace function public.create_order_with_stock(
  p_order_id      text,
  p_customer_name text,
  p_email         text,
  p_phone         text,
  p_address       text,
  p_city          text,
  p_postal_code   text,
  p_notes         text,
  p_gift_wrap     boolean,
  p_gift_message  text,
  p_coupon_code   text,
  p_items         jsonb
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  c_max_lines    constant integer := 20;
  c_max_quantity constant integer := 20;

  s              public.store_settings%rowtype;
  v_item         jsonb;
  v_variant_id   uuid;
  v_quantity     integer;
  v_line_count   integer;
  v_price        integer;
  v_stock        integer;
  v_active       boolean;
  v_prod_active  boolean;
  v_phone_digits text;
  v_recent       integer;
  v_coupon_code  text;
  v_coupon_pct   integer := 0;
  v_subtotal     integer := 0;
  v_discount     integer := 0;
  v_delivery     integer;
  v_gift_wrap    boolean := coalesce(p_gift_wrap, false);
  v_gift_fee     integer := 0;
  v_total        integer;
begin
  select * into s from public.store_settings where id = 1;
  if not found then
    raise exception 'store settings are missing';
  end if;

  -- Input checks -------------------------------------------------------
  if p_order_id is null or p_order_id !~ '^ORD-[A-Za-z0-9_-]{6,20}$' then
    raise exception 'invalid order id';
  end if;
  if coalesce(btrim(p_customer_name), '') = '' or length(p_customer_name) > 120 then
    raise exception 'Please enter your full name.';
  end if;
  if p_email is null or length(p_email) > 254
     or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  v_phone_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(p_phone) > 30 or length(v_phone_digits) not between 10 and 15 then
    raise exception 'Please enter a valid phone number.';
  end if;
  if coalesce(btrim(p_address), '') = '' or length(p_address) > 500 then
    raise exception 'Please enter your address.';
  end if;
  if coalesce(btrim(p_city), '') = '' or length(p_city) > 100 then
    raise exception 'Please enter your city.';
  end if;
  if length(coalesce(p_postal_code, '')) > 20
     or length(coalesce(p_notes, '')) > 1000
     or length(coalesce(p_gift_message, '')) > 500
     or length(coalesce(p_coupon_code, '')) > 50 then
    raise exception 'One of the fields is too long.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Your bag is empty.';
  end if;
  v_line_count := jsonb_array_length(p_items);
  if v_line_count = 0 then
    raise exception 'Your bag is empty.';
  end if;
  if v_line_count > c_max_lines then
    raise exception 'Too many different items in one order.';
  end if;
  if (select count(distinct item->>'variantId')
        from jsonb_array_elements(p_items) as item) <> v_line_count then
    raise exception 'The same item appears twice in the order.';
  end if;

  -- Abuse limit: orders per phone number in the last 24 hours ----------
  select count(*) into v_recent
  from public.orders o
  where regexp_replace(o.phone, '\D', '', 'g') = v_phone_digits
    and o.created_at > now() - interval '24 hours';
  if v_recent >= s.max_orders_per_phone_per_day then
    raise exception 'Too many orders from this phone number today. Please contact us to order more.';
  end if;

  -- Coupon -------------------------------------------------------------
  if nullif(btrim(p_coupon_code), '') is not null then
    select c.code, c.discount_percentage into v_coupon_code, v_coupon_pct
    from public.coupons c
    where upper(c.code) = upper(btrim(p_coupon_code))
      and c.is_active
      and (c.expires_at is null or c.expires_at > now())
    limit 1;
    if not found then
      raise exception 'Invalid or expired coupon code.';
    end if;
  end if;

  -- Lock referenced variants, validate and price each line ------------
  perform 1
  from public.product_variants
  where id in (
    select (item->>'variantId')::uuid
    from jsonb_array_elements(p_items) as item
  )
  for update;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variantId')::uuid;
    v_quantity   := (v_item->>'quantity')::integer;

    if v_quantity is null or v_quantity < 1 or v_quantity > c_max_quantity then
      raise exception 'Invalid quantity in your bag.';
    end if;

    select v.price, v.stock, v.is_active, p.is_active
      into v_price, v_stock, v_active, v_prod_active
    from public.product_variants v
    join public.products p on p.id = v."productId"
    where v.id = v_variant_id;

    if not found then
      raise exception 'An item in your bag no longer exists.';
    end if;
    if not coalesce(v_active, false) or not coalesce(v_prod_active, false) then
      raise exception 'An item in your bag is no longer available.';
    end if;
    if v_stock < v_quantity then
      raise exception 'Not enough stock for an item in your bag.';
    end if;

    v_subtotal := v_subtotal + v_price * v_quantity;
  end loop;

  -- Totals (all amounts from the database) ------------------------------
  v_discount := floor(v_subtotal * v_coupon_pct / 100.0)::integer;
  v_delivery := case
    when s.free_delivery_threshold is not null and v_subtotal >= s.free_delivery_threshold then 0
    else s.delivery_fee
  end;
  if v_gift_wrap then
    v_gift_fee := s.gift_wrap_fee;
  end if;
  v_total := v_subtotal - v_discount + v_delivery + v_gift_fee;

  -- Write the order -----------------------------------------------------
  insert into public.orders (
    id, user_id, "customerName", email, phone, address, city,
    postal_code, notes, "giftWrap", "giftMessage",
    subtotal, delivery_fee, gift_wrap_fee, discount_amount, "totalAmount",
    coupon_code, payment_method, status
  ) values (
    p_order_id, auth.uid(), btrim(p_customer_name), btrim(p_email), btrim(p_phone),
    btrim(p_address), btrim(p_city),
    nullif(btrim(p_postal_code), ''), nullif(btrim(p_notes), ''),
    v_gift_wrap, case when v_gift_wrap then nullif(btrim(p_gift_message), '') end,
    v_subtotal, v_delivery, v_gift_fee, v_discount, v_total,
    v_coupon_code, 'COD', 'pending'
  );

  insert into public.order_items (
    id, "orderId", "productId", "variantId", name, "variantSize",
    quantity, price_at_purchase
  )
  select
    gen_random_uuid(), p_order_id, v."productId", v.id, p.name, v.size,
    (item->>'quantity')::integer, v.price
  from jsonb_array_elements(p_items) as item
  join public.product_variants v on v.id = (item->>'variantId')::uuid
  join public.products p on p.id = v."productId";

  update public.product_variants v
     set stock = v.stock - (item->>'quantity')::integer
    from jsonb_array_elements(p_items) as item
   where v.id = (item->>'variantId')::uuid;

  return p_order_id;
end;
$$;

revoke all on function public.create_order_with_stock(
  text, text, text, text, text, text, text, text, boolean, text, text, jsonb
) from public;
grant execute on function public.create_order_with_stock(
  text, text, text, text, text, text, text, text, boolean, text, text, jsonb
) to anon, authenticated;

create index if not exists idx_orders_phone_digits_created
  on public.orders ((regexp_replace(phone, '\D', '', 'g')), created_at desc);

-- ---------------------------------------------------------------------
-- 7. Tracking view now includes the gift-wrap fee
-- ---------------------------------------------------------------------
create or replace function public.get_order_tracking(p_order_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id',              o.id,
    'customerName',    o."customerName",
    'city',            o.city,
    'giftWrap',        o."giftWrap",
    'subtotal',        o.subtotal,
    'delivery_fee',    o.delivery_fee,
    'gift_wrap_fee',   o.gift_wrap_fee,
    'discount_amount', o.discount_amount,
    'coupon_code',     o.coupon_code,
    'totalAmount',     o."totalAmount",
    'payment_method',  o.payment_method,
    'status',          o.status,
    'createdAt',       o.created_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',                i.id,
        'orderId',           i."orderId",
        'productId',         i."productId",
        'variantId',         i."variantId",
        'name',              i.name,
        'variantSize',       i."variantSize",
        'quantity',          i.quantity,
        'price_at_purchase', i.price_at_purchase
      ))
      from public.order_items i
      where i."orderId" = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.id = p_order_id;
$$;

revoke all on function public.get_order_tracking(text) from public;
grant execute on function public.get_order_tracking(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Give stock back when an order is cancelled or returned
--    (and take it again if the order is reopened)
-- ---------------------------------------------------------------------
create or replace function public.orders_restock_on_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_was_released boolean := old.status in ('cancelled', 'returned');
  v_now_released boolean := new.status in ('cancelled', 'returned');
begin
  if v_was_released = v_now_released then
    return new;
  end if;

  perform 1
  from public.product_variants
  where id in (select "variantId" from public.order_items where "orderId" = new.id)
  for update;

  if v_now_released then
    update public.product_variants v
       set stock = v.stock + i.quantity
      from public.order_items i
     where i."orderId" = new.id and v.id = i."variantId";
  else
    if exists (
      select 1
      from public.order_items i
      join public.product_variants v on v.id = i."variantId"
      where i."orderId" = new.id and v.stock < i.quantity
    ) then
      raise exception 'Not enough stock to reopen this order.';
    end if;
    update public.product_variants v
       set stock = v.stock - i.quantity
      from public.order_items i
     where i."orderId" = new.id and v.id = i."variantId";
  end if;

  return new;
end;
$$;

drop trigger if exists orders_restock on public.orders;
create trigger orders_restock
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status)
  execute function public.orders_restock_on_status();

-- ---------------------------------------------------------------------
-- 9. Save a product's sizes in one transaction, never deleting a size
--    (sizes left out are deactivated so order history stays intact)
-- ---------------------------------------------------------------------
create or replace function public.admin_save_variants(
  p_product_id uuid,
  p_variants   jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v        jsonb;
  v_id     uuid;
  v_size   text;
  v_price  integer;
  v_stock  integer;
  v_keep   uuid[] := '{}';
begin
  if not public.is_admin() then
    raise exception 'Not allowed.';
  end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'Product not found.';
  end if;
  if p_variants is null or jsonb_typeof(p_variants) <> 'array'
     or jsonb_array_length(p_variants) = 0 then
    raise exception 'A product needs at least one size.';
  end if;

  for v in select * from jsonb_array_elements(p_variants)
  loop
    v_size := btrim(coalesce(v->>'size', ''));
    if v_size = '' then
      raise exception 'Every size needs a name, e.g. 50ml.';
    end if;
    if coalesce(v->>'price', '') !~ '^[0-9]+$' then
      raise exception 'Price for % must be a whole PKR amount of 0 or more.', v_size;
    end if;
    if coalesce(v->>'stock', '') !~ '^[0-9]+$' then
      raise exception 'Stock for % must be a whole number of 0 or more.', v_size;
    end if;
    v_price := (v->>'price')::integer;
    v_stock := (v->>'stock')::integer;

    if nullif(v->>'id', '') is not null then
      update public.product_variants
         set size      = v_size,
             price     = v_price,
             stock     = v_stock,
             sku       = nullif(btrim(coalesce(v->>'sku', '')), ''),
             is_active = coalesce((v->>'is_active')::boolean, true)
       where id = (v->>'id')::uuid and "productId" = p_product_id
       returning id into v_id;
      if v_id is null then
        raise exception 'Size % does not belong to this product.', v_size;
      end if;
    else
      insert into public.product_variants ("productId", size, price, stock, sku, is_active)
      values (
        p_product_id, v_size, v_price, v_stock,
        nullif(btrim(coalesce(v->>'sku', '')), ''),
        coalesce((v->>'is_active')::boolean, true)
      )
      returning id into v_id;
    end if;

    v_keep := v_keep || v_id;
    v_id := null;
  end loop;

  update public.product_variants
     set is_active = false
   where "productId" = p_product_id
     and not (id = any (v_keep));
end;
$$;

revoke all on function public.admin_save_variants(uuid, jsonb) from public;
grant execute on function public.admin_save_variants(uuid, jsonb) to authenticated;

commit;
