-- =====================================================================
-- Aroma Affaire: a photo for each size, a Sold-out switch, and no
-- delivery fee unless the admin sets one.
--
-- Apply AFTER 20261211_product_images_storage.sql, in the Supabase SQL
-- editor, BEFORE deploying the code that uses it. It runs in one
-- transaction and can be run again safely.
--
--   * product_variants.image_url: optional photo for one size. The shop
--     falls back to the product's main photo when it is empty.
--   * products.sold_out: the admin's Sold-out switch. A sold-out product
--     stays in the shop, marked Sold out, and cannot be ordered.
--   * store_settings.delivery_fee now defaults to 0. A fee still at the
--     old automatic 200 is reset to 0; set your own in Fees & coupons.
-- =====================================================================

begin;

alter table public.product_variants add column if not exists image_url text;
alter table public.products add column if not exists sold_out boolean not null default false;

alter table public.store_settings alter column delivery_fee set default 0;
update public.store_settings set delivery_fee = 0, updated_at = now()
 where id = 1 and delivery_fee = 200;

-- ---------------------------------------------------------------------
-- Orders: refuse sold-out products (otherwise unchanged)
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
  v_sold_out     boolean;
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

    select v.price, v.stock, v.is_active, p.is_active, p.sold_out
      into v_price, v_stock, v_active, v_prod_active, v_sold_out
    from public.product_variants v
    join public.products p on p.id = v."productId"
    where v.id = v_variant_id;

    if not found then
      raise exception 'An item in your bag no longer exists.';
    end if;
    if not coalesce(v_active, false) or not coalesce(v_prod_active, false) then
      raise exception 'An item in your bag is no longer available.';
    end if;
    if coalesce(v_sold_out, false) then
      raise exception 'An item in your bag is sold out.';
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

-- ---------------------------------------------------------------------
-- Saving sizes: also saves each size's photo (otherwise unchanged)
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
  v_image  text;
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
    v_image := nullif(btrim(coalesce(v->>'image_url', '')), '');
    if v_image is not null and (v_image !~ '^https://' or length(v_image) > 1000) then
      raise exception 'The photo for % must be an https:// link.', v_size;
    end if;

    if nullif(v->>'id', '') is not null then
      update public.product_variants
         set size      = v_size,
             price     = v_price,
             stock     = v_stock,
             sku       = nullif(btrim(coalesce(v->>'sku', '')), ''),
             is_active = coalesce((v->>'is_active')::boolean, true),
             image_url = v_image
       where id = (v->>'id')::uuid and "productId" = p_product_id
       returning id into v_id;
      if v_id is null then
        raise exception 'Size % does not belong to this product.', v_size;
      end if;
    else
      insert into public.product_variants ("productId", size, price, stock, sku, is_active, image_url)
      values (
        p_product_id, v_size, v_price, v_stock,
        nullif(btrim(coalesce(v->>'sku', '')), ''),
        coalesce((v->>'is_active')::boolean, true),
        v_image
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
