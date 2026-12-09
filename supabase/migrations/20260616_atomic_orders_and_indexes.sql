-- =====================================================================
-- Aroma Affaire: atomic order creation + indexes for tracking & FKs
--
-- Apply this migration once via the Supabase SQL editor (or `supabase
-- db push` if you wire up the CLI). It is idempotent — every CREATE is
-- guarded by IF NOT EXISTS or OR REPLACE.
-- =====================================================================

-- 1. Performance indexes ----------------------------------------------

-- Tracking lookups by digits-only phone (matches the normalization
-- the API will apply at lookup time).
create index if not exists idx_orders_phone_digits
  on public.orders ((regexp_replace(phone, '\D', '', 'g')));

-- The admin orders list and "my orders" view sort by recency.
create index if not exists idx_orders_created_at
  on public.orders (created_at desc);

create index if not exists idx_orders_user_id
  on public.orders (user_id);

create index if not exists idx_orders_status
  on public.orders (status);

-- Foreign-key columns don't get implicit indexes in Postgres.
create index if not exists idx_order_items_orderid
  on public.order_items ("orderId");

create index if not exists idx_product_variants_productid
  on public.product_variants ("productId");

create index if not exists idx_wishlists_user_id
  on public.wishlists (user_id);

create index if not exists idx_wishlists_productid
  on public.wishlists ("productId");

create index if not exists idx_reviews_productid
  on public.reviews ("productId");

create index if not exists idx_reviews_user_id
  on public.reviews (user_id);


-- 2. Atomic order creation function -----------------------------------
--
-- Replaces the racy, multi-statement client-side flow in
-- src/lib/supabase/queries/orders.ts. Runs in a single transaction:
--
--   * SELECT ... FOR UPDATE locks every referenced variant row so two
--     concurrent checkouts can't both succeed with the last unit.
--   * Re-verifies stock and active status server-side.
--   * Inserts the order header, the line items and decrements stock.
--   * RAISEs on any violation; the whole transaction rolls back.
--
-- p_items is a JSONB array of objects with this shape:
--   {
--     "productId":         <uuid>,
--     "variantId":         <uuid>,
--     "name":              <text>,
--     "variantSize":       <text>,
--     "quantity":          <int>,
--     "price_at_purchase": <int>   -- server-trusted, not from client
--   }

create or replace function public.create_order_with_stock(
  p_order_id        text,
  p_user_id         uuid,
  p_customer_name   text,
  p_email           text,
  p_phone           text,
  p_address         text,
  p_city            text,
  p_postal_code     text,
  p_notes           text,
  p_gift_wrap       boolean,
  p_gift_message    text,
  p_subtotal        integer,
  p_delivery_fee    integer,
  p_discount_amount integer,
  p_total_amount    integer,
  p_coupon_code     text,
  p_items           jsonb
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item        jsonb;
  v_variant_id  uuid;
  v_quantity    int;
  v_stock       int;
  v_is_active   boolean;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'order must contain at least one item';
  end if;

  -- Lock every referenced variant row up-front. Without this lock two
  -- parallel transactions can both read stock=1 and both decrement
  -- to 0, overselling the last unit.
  perform 1
  from public.product_variants
  where id in (
    select (item->>'variantId')::uuid
    from jsonb_array_elements(p_items) as item
  )
  for update;

  -- Verify stock and active state inside the locked window.
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variantId')::uuid;
    v_quantity   := (v_item->>'quantity')::int;

    if v_quantity is null or v_quantity <= 0 then
      raise exception 'invalid quantity for variant %', v_variant_id;
    end if;

    select stock, is_active
      into v_stock, v_is_active
    from public.product_variants
    where id = v_variant_id;

    if not found then
      raise exception 'variant % not found', v_variant_id;
    end if;
    if not coalesce(v_is_active, false) then
      raise exception 'variant % is no longer available', v_variant_id;
    end if;
    if v_stock < v_quantity then
      raise exception 'insufficient stock for variant %', v_variant_id;
    end if;
  end loop;

  -- Insert the order header.
  insert into public.orders (
    id, user_id, "customerName", email, phone, address, city,
    postal_code, notes, "giftWrap", "giftMessage",
    subtotal, delivery_fee, discount_amount, "totalAmount",
    coupon_code, payment_method, status
  ) values (
    p_order_id, p_user_id, p_customer_name, p_email, p_phone, p_address, p_city,
    p_postal_code, p_notes, p_gift_wrap, p_gift_message,
    p_subtotal, p_delivery_fee, p_discount_amount, p_total_amount,
    p_coupon_code, 'COD', 'pending'
  );

  -- Insert each line item and decrement stock.
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variantId')::uuid;
    v_quantity   := (v_item->>'quantity')::int;

    insert into public.order_items (
      "orderId", "productId", "variantId", name, "variantSize",
      quantity, price_at_purchase
    ) values (
      p_order_id,
      (v_item->>'productId')::uuid,
      v_variant_id,
      v_item->>'name',
      v_item->>'variantSize',
      v_quantity,
      (v_item->>'price_at_purchase')::int
    );

    update public.product_variants
      set stock = stock - v_quantity
    where id = v_variant_id;
  end loop;

  return p_order_id;
end;
$$;

-- Allow the public roles used by the API to invoke it.
grant execute on function public.create_order_with_stock(
  text, uuid, text, text, text, text, text, text, text,
  boolean, text, integer, integer, integer, integer, text, jsonb
) to anon, authenticated, service_role;
