import { createClient } from '@/lib/supabase/server';
import { ANALYTICS_EVENTS, ANALYTICS_PAGES, CAMPAIGN_TAG, isTrafficSource } from '@/lib/store-analytics';
import { isUuid } from '@/lib/validation';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  if (!rateLimit(`analytics:${clientIp(request)}`, 120, 60_000)) {
    return new Response(null, { status: 429 });
  }
  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload.session !== 'string' || !isUuid(payload.session)
    || !ANALYTICS_EVENTS.some((event) => event === payload.event)
    || !ANALYTICS_PAGES.some((page) => page === payload.page)
    || !isTrafficSource(payload.source)
    || typeof payload.campaign !== 'string' || (payload.campaign !== '' && !CAMPAIGN_TAG.test(payload.campaign))) {
    return new Response(null, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc('record_store_event', {
      p_session: payload.session,
      p_event: payload.event,
      p_page: payload.page,
      p_source: payload.source,
      p_campaign: payload.campaign,
    });
    if (error) return new Response(null, { status: 503 });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
