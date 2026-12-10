import { analyticsPage, CAMPAIGN_TAG, classifyTraffic, isTrafficSource, type StoreEvent } from '@/lib/store-analytics';

const SESSION_KEY = 'aroma-visit';
const SESSION_TIMEOUT = 30 * 60_000;

export function trackStoreEvent(event: StoreEvent) {
  const page = analyticsPage(window.location.pathname);
  if (!page || navigator.doNotTrack === '1') return;

  try {
    const now = Date.now();
    const url = new URL(window.location.href);
    const source = classifyTraffic(url, document.referrer);
    const tag = url.searchParams.get('utm_source')?.trim().toLowerCase();
    const tagged = isTrafficSource(tag);
    const rawCampaign = (url.searchParams.get('utm_campaign') ?? '').toLowerCase();
    const campaign = tagged && CAMPAIGN_TAG.test(rawCampaign) ? rawCampaign : '';
    const previous = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    const previousSource = isTrafficSource(previous?.source) ? previous.source : 'referral';
    const taggedArrival = tagged
      && (previous?.source !== source || (campaign !== '' && previous?.campaign !== campaign));
    const visit = previous && now - previous.activeAt < SESSION_TIMEOUT && !taggedArrival
      ? { session: previous.session, source: previousSource, campaign: previousSource === previous.source ? previous.campaign : '' }
      : {
          session: crypto.randomUUID(),
          source,
          campaign,
        };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...visit, activeAt: now }));

    const body = JSON.stringify({
      session: visit.session, source: visit.source, campaign: visit.campaign, event, page,
    });
    if (navigator.sendBeacon?.('/api/analytics', new Blob([body], { type: 'application/json' }))) return;
    void fetch('/api/analytics', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Analytics must never block navigation or checkout.
  }
}
