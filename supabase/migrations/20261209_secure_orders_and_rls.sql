-- =====================================================================
-- Aroma Affaire: secure order creation + row-level security lockdown
--
-- Replaces 20260616's create_order_with_stock, which accepted prices and
-- totals from the caller and could be called directly with the public
-- (anon) key: anyone could create an order at any price.
--
-- After this migration:
--   * create_order_with_stock takes only customer details and
--     (variantId, quantity) pairs. Prices, names, sizes and totals are
--     read from the database inside the function. The order's user_id
--     is auth.uid(), never a caller-supplied value.
--   * Every app table has RLS on, with only the policies below. Any
--     policy that existed before on these tables is dropped.
--   * Guests track orders through get_order_tracking(), which returns
--     a view without address, email, phone or notes.
--
-- Apply once in the Supabase SQL editor. It runs in one transaction:
-- if any statement fails, nothing is changed.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Remove the unsafe function (old signature)
-- ---------------------------------------------------------------------
drop function if exists public.create_order_with_stock(
  text, uuid, text, text, text, text, text, text, text,
  boolean, text, integer, integer, integer, integer, text, jsonb
);

-- ---------------------------------------------------------------------
-- 2. Admin check used by policies
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Server-priced, atomic order creation
-- ---------------------------------------------------------------------
-- p_items: JSON array of { "variantId": <uuid>, "quantity": <int> }.
-- Any other keys (price, name, ...) are ignored.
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
  -- Fees as charged today. Change them here, in one place.
  c_delivery_fee  constant integer := 0;
  c_gift_wrap_fee constant integer := 10;
  c_max_lines     constant integer := 20;
  c_max_quantity  constant integer := 20;

  v_item        jsonb;
  v_variant_id  uuid;
  v_quantity    integer;
  v_line_count  integer;
  v_price       integer;
  v_stock       integer;
  v_active      boolean;
  v_prod_active boolean;
  v_subtotal    integer := 0;
  v_discount    integer := 0;
  v_gift_wrap   boolean := coalesce(p_gift_wrap, false);
  v_total       integer;
begin
  -- Input checks -------------------------------------------------------
  if p_order_id is null or p_order_id !~ '^ORD-[A-Za-z0-9_-]{6,20}$' then
    raise exception 'invalid order id';
  end if;
  if coalesce(btrim(p_customer_name), '') = '' or length(p_customer_name) > 120 then
    raise exception 'invalid customer name';
  end if;
  if p_email is null or length(p_email) > 254
     or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid email';
  end if;
  if p_phone is null or length(p_phone) > 30
     or length(regexp_replace(p_phone, '\D', '', 'g')) not between 10 and 15 then
    raise exception 'invalid phone number';
  end if;
  if coalesce(btrim(p_address), '') = '' or length(p_address) > 500 then
    raise exception 'invalid address';
  end if;
  if coalesce(btrim(p_city), '') = '' or length(p_city) > 100 then
    raise exception 'invalid city';
  end if;
  if length(coalesce(p_postal_code, '')) > 20
     or length(coalesce(p_notes, '')) > 1000
     or length(coalesce(p_gift_message, '')) > 500
     or length(coalesce(p_coupon_code, '')) > 50 then
    raise exception 'a field is too long';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'order must contain at least one item';
  end if;
  v_line_count := jsonb_array_length(p_items);
  if v_line_count = 0 then
    raise exception 'order must contain at least one item';
  end if;
  if v_line_count > c_max_lines then
    raise exception 'too many items in one order';
  end if;
  if (select count(distinct item->>'variantId')
        from jsonb_array_elements(p_items) as item) <> v_line_count then
    raise exception 'the same item appears twice in the order';
  end if;

  -- Lock every referenced variant so concurrent checkouts can't both
  -- take the last unit.
  perform 1
  from public.product_variants
  where id in (
    select (item->>'variantId')::uuid
    from jsonb_array_elements(p_items) as item
  )
  for update;

  -- Validate each line and price it from the database -----------------
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variantId')::uuid;
    v_quantity   := (v_item->>'quantity')::integer;

    if v_quantity is null or v_quantity < 1 or v_quantity > c_max_quantity then
      raise exception 'invalid quantity';
    end if;

    select v.price, v.stock, v.is_active, p.is_active
      into v_price, v_stock, v_active, v_prod_active
    from public.product_variants v
    join public.products p on p.id = v."productId"
    where v.id = v_variant_id;

    if not found then
      raise exception 'an item in your bag no longer exists';
    end if;
    if not coalesce(v_active, false) or not coalesce(v_prod_active, false) then
      raise exception 'an item in your bag is no longer available';
    end if;
    if v_stock < v_quantity then
      raise exception 'not enough stock for an item in your bag';
    end if;

    v_subtotal := v_subtotal + v_price * v_quantity;
  end loop;

  v_total := v_subtotal + c_delivery_fee
           + case when v_gift_wrap then c_gift_wrap_fee else 0 end
           - v_discount;

  -- Write the order -----------------------------------------------------
  insert into public.orders (
    id, user_id, "customerName", email, phone, address, city,
    postal_code, notes, "giftWrap", "giftMessage",
    subtotal, delivery_fee, discount_amount, "totalAmount",
    coupon_code, payment_method, status
  ) values (
    p_order_id, auth.uid(), btrim(p_customer_name), btrim(p_email), btrim(p_phone),
    btrim(p_address), btrim(p_city),
    nullif(btrim(p_postal_code), ''), nullif(btrim(p_notes), ''),
    v_gift_wrap, case when v_gift_wrap then nullif(btrim(p_gift_message), '') end,
    v_subtotal, c_delivery_fee, v_discount, v_total,
    nullif(btrim(p_coupon_code), ''), 'COD', 'pending'
  );

  insert into public.order_items (
    id, "orderId", "productId", "variantId", name, "variantSize",
    quantity, price_at_purchase
  )
  select
    gen_random_uuid(),
    p_order_id,
    v."productId",
    v.id,
    p.name,
    v.size,
    (item->>'quantity')::integer,
    v.price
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

-- Functions are executable by PUBLIC by default; be explicit.
revoke all on function public.create_order_with_stock(
  text, text, text, text, text, text, text, text, boolean, text, text, jsonb
) from public;
grant execute on function public.create_order_with_stock(
  text, text, text, text, text, text, text, text, boolean, text, text, jsonb
) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Public order tracking (no address, email, phone or notes)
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
    'discount_amount', o.discount_amount,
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
-- 5. Row-level security
-- ---------------------------------------------------------------------
-- Drop every existing policy on the app's tables so only the ones below
-- apply. (Permissive policies are OR-ed together, so one loose leftover
-- policy would undo everything here.)
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('products', 'product_variants', 'orders', 'order_items',
                        'admins', 'wishlists', 'reviews', 'coupons')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

-- products: anyone reads active products; admins do everything.
alter table public.products enable row level security;
create policy products_public_read on public.products
  for select to anon, authenticated
  using (is_active);
create policy products_admin_all on public.products
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- product_variants: anyone reads variants of active products; admins do everything.
alter table public.product_variants enable row level security;
create policy variants_public_read on public.product_variants
  for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_variants."productId" and p.is_active
  ));
create policy variants_admin_all on public.product_variants
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- orders: no direct inserts (only create_order_with_stock); a signed-in
-- customer reads their own; admins do everything.
alter table public.orders enable row level security;
create policy orders_owner_read on public.orders
  for select to authenticated
  using (user_id = auth.uid());
create policy orders_admin_all on public.orders
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- order_items: same as orders.
alter table public.order_items enable row level security;
create policy order_items_owner_read on public.order_items
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_items."orderId" and o.user_id = auth.uid()
  ));
create policy order_items_admin_all on public.order_items
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- admins: a user can only see their own row. Granting admin is done with
-- the service-role key (scripts/add-admin.mjs), which bypasses RLS.
alter table public.admins enable row level security;
create policy admins_self_read on public.admins
  for select to authenticated
  using (id = auth.uid());

-- Optional tables: only touched if they exist.
do $$
begin
  if to_regclass('public.wishlists') is not null then
    execute 'alter table public.wishlists enable row level security';
    execute $p$create policy wishlists_owner_all on public.wishlists
      for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid())$p$;
  end if;

  if to_regclass('public.reviews') is not null then
    execute 'alter table public.reviews enable row level security';
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'reviews'
                 and column_name = 'is_approved') then
      execute $p$create policy reviews_public_read on public.reviews
        for select to anon, authenticated
        using (is_approved)$p$;
    end if;
    execute $p$create policy reviews_owner_insert on public.reviews
      for insert to authenticated
      with check (user_id = auth.uid())$p$;
    execute $p$create policy reviews_admin_all on public.reviews
      for all to authenticated
      using (public.is_admin()) with check (public.is_admin())$p$;
  end if;

  if to_regclass('public.coupons') is not null then
    execute 'alter table public.coupons enable row level security';
    execute $p$create policy coupons_admin_all on public.coupons
      for all to authenticated
      using (public.is_admin()) with check (public.is_admin())$p$;
  end if;
end;
$$;

commit;

-- ---------------------------------------------------------------------
-- After applying, check with the public key that these FAIL or return
-- nothing (replace <url> and <anon-key>):
--
--   curl "<url>/rest/v1/orders?select=*" -H "apikey: <anon-key>"            -> []
--   curl "<url>/rest/v1/order_items?select=*" -H "apikey: <anon-key>"       -> []
--   curl "<url>/rest/v1/admins?select=*" -H "apikey: <anon-key>"            -> []
--   curl -X PATCH "<url>/rest/v1/product_variants?id=not.is.null" \
--        -H "apikey: <anon-key>" -H "Content-Type: application/json" \
--        -d '{"price":1}'                                                  -> 0 rows changed
-- ---------------------------------------------------------------------
