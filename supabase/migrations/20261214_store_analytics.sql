begin;

create table if not exists public.store_events (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  event_name text not null check (event_name in ('page_view', 'shop_click', 'product_click', 'add_to_bag', 'checkout_view')),
  page text not null check (page in ('home', 'shop', 'product', 'bag', 'checkout', 'tracking', 'receipt', 'story')),
  source text not null check (source in ('direct', 'google', 'tiktok', 'referral')),
  campaign text not null default '' check (campaign = '' or campaign ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  created_at timestamptz not null default now()
);

create index if not exists store_events_created_at_idx on public.store_events (created_at);
create index if not exists store_events_session_id_idx on public.store_events (session_id);
alter table public.store_events enable row level security;
revoke all on public.store_events from public, anon, authenticated;
grant select on public.store_events to authenticated;
drop policy if exists store_events_admin_read on public.store_events;
create policy store_events_admin_read on public.store_events
  for select to authenticated using (public.is_admin());

-- Only fixed event and page names, a random session ID and campaign tags are accepted.
create or replace function public.record_store_event(
  p_session uuid, p_event text, p_page text, p_source text, p_campaign text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_session is null then return; end if;
  if p_source is null or p_source not in ('direct', 'google', 'tiktok', 'referral') then
    raise exception 'Invalid traffic source.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_session::text, 0));
  if (select count(*) from public.store_events where session_id = p_session) >= 200 then
    return;
  end if;
  insert into public.store_events (session_id, event_name, page, source, campaign)
  values (p_session, p_event, p_page, p_source, coalesce(p_campaign, ''));
end;
$$;

revoke all on function public.record_store_event(uuid, text, text, text, text) from public;
grant execute on function public.record_store_event(uuid, text, text, text, text) to anon, authenticated;

create or replace function public.admin_store_analytics()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with period as (
    select now() - interval '30 days' as starts_at
  ), events as (
    select * from public.store_events, period where created_at >= starts_at
  ), attribution as (
    select distinct on (session_id) session_id,
      case when source in ('direct', 'google', 'tiktok', 'referral') then source else 'referral' end as source,
      case when source in ('direct', 'google', 'tiktok', 'referral') then campaign else '' end as campaign
    from events order by session_id, created_at, id
  ), sources as (
    select source, campaign, count(*) as visits
    from attribution
    group by source, campaign order by visits desc, source, campaign limit 30
  )
  select case when public.is_admin() then jsonb_build_object(
    'visits', (select count(*) from attribution),
    'pageViews', count(*) filter (where event_name = 'page_view'),
    'shopClicks', count(*) filter (where event_name = 'shop_click'),
    'productClicks', count(*) filter (where event_name = 'product_click'),
    'addsToBag', count(*) filter (where event_name = 'add_to_bag'),
    'checkoutVisits', count(distinct session_id) filter (where event_name = 'checkout_view'),
    'orders', (select count(*) from public.orders, period where created_at >= starts_at),
    'sources', (select coalesce(jsonb_agg(to_jsonb(sources) order by visits desc, source, campaign), '[]'::jsonb) from sources)
  ) end from events;
$$;

revoke all on function public.admin_store_analytics() from public, anon;
grant execute on function public.admin_store_analytics() to authenticated;

commit;
