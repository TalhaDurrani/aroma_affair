begin;

-- Historical deliveries have no cash record until staff confirm receipt.
create table if not exists public.order_cod_payments (
  order_id text primary key references public.orders(id) on delete cascade,
  amount integer not null check (amount > 0),
  collected_at timestamptz not null
);

alter table public.order_cod_payments enable row level security;
revoke all on public.order_cod_payments from public, anon, authenticated;
grant select on public.order_cod_payments to authenticated;
drop policy if exists order_cod_payments_admin_read on public.order_cod_payments;
create policy order_cod_payments_admin_read on public.order_cod_payments
  for select to authenticated using (public.is_admin());

create or replace function public.admin_set_cod_payment(
  p_order_id text,
  p_collected boolean,
  p_expected_collected_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.order_cod_payments%rowtype;
begin
  if not public.is_admin() then
    raise insufficient_privilege;
  end if;
  if p_collected is null or (not p_collected and p_expected_collected_at is null) then
    raise exception 'A valid cash action is required.';
  end if;

  -- Changing fulfilment status and recording cash serialize on the order row.
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise no_data_found;
  end if;

  select * into v_payment from public.order_cod_payments where order_id = p_order_id;
  if not p_collected then
    if v_payment.order_id is not null then
      if v_payment.collected_at is distinct from p_expected_collected_at then
        raise exception 'The cash record changed. Reload the order and try again.';
      end if;
      delete from public.order_cod_payments where order_id = p_order_id;
    end if;
    return null;
  end if;

  if v_payment.order_id is null then
    if v_order.status is distinct from 'delivered' or v_order.payment_method is distinct from 'COD'
      or coalesce(v_order."totalAmount", 0) <= 0 then
      raise exception 'Cash can only be recorded for a delivered order with a balance.';
    end if;
    insert into public.order_cod_payments (order_id, amount, collected_at)
      values (p_order_id, v_order."totalAmount", clock_timestamp())
      returning * into v_payment;
  end if;
  return jsonb_build_object('amount', v_payment.amount, 'collected_at', v_payment.collected_at);
end;
$$;

create or replace function public.admin_cod_summary()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when public.is_admin() then jsonb_build_object(
    'collectedAmount', coalesce(sum(c.amount), 0),
    'unrecordedCount', count(*) filter (where o.status = 'delivered' and o."totalAmount" > 0 and c.order_id is null),
    'unrecordedAmount', coalesce(sum(o."totalAmount") filter (
      where o.status = 'delivered' and o."totalAmount" > 0 and c.order_id is null
    ), 0)
  ) end
  from public.orders o left join public.order_cod_payments c on c.order_id = o.id
  where public.is_admin() and (o.payment_method = 'COD' or c.order_id is not null);
$$;

-- Return one text value so PostgREST's result-row limit cannot truncate the export.
create or replace function public.admin_cod_export()
returns text
language sql
stable
set search_path = ''
as $$
  select case when public.is_admin() then
    'Order ID,Placed at (UTC),Order status,Order total (PKR),Cash received (PKR),Cash recorded at (UTC)'
    || coalesce(E'\r\n' || string_agg(
      format('"%s",%s,"%s",%s,%s,%s',
        -- Quote text and prefix unusual leading characters to keep spreadsheet formulas inert.
        replace(case when o.id ~ '^[a-zA-Z0-9]' then o.id else '''' || o.id end, '"', '""'),
        to_char(o.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        replace(case when o.status ~ '^[a-zA-Z0-9]' then o.status else '''' || o.status end, '"', '""'),
        o."totalAmount", c.amount,
        to_char(c.collected_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      ), E'\r\n' order by o.created_at desc, o.id
    ), '') end
  from public.orders o left join public.order_cod_payments c on c.order_id = o.id
  where public.is_admin() and (o.payment_method = 'COD' or c.order_id is not null);
$$;

revoke all on function public.admin_set_cod_payment(text, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_cod_summary() from public, anon, authenticated;
revoke all on function public.admin_cod_export() from public, anon, authenticated;
grant execute on function public.admin_set_cod_payment(text, boolean, timestamptz) to authenticated;
grant execute on function public.admin_cod_summary() to authenticated;
grant execute on function public.admin_cod_export() to authenticated;

commit;
