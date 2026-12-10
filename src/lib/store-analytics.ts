export const ANALYTICS_EVENTS = ['page_view', 'shop_click', 'product_click', 'add_to_bag', 'checkout_view'] as const;
export const ANALYTICS_PAGES = ['home', 'shop', 'product', 'bag', 'checkout', 'tracking', 'receipt', 'story'] as const;
export const ANALYTICS_SOURCES = ['direct', 'google', 'tiktok', 'referral'] as const;
export const CAMPAIGN_TAG = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export type StoreEvent = typeof ANALYTICS_EVENTS[number];
export type TrafficSource = typeof ANALYTICS_SOURCES[number];

export function isTrafficSource(value: unknown): value is TrafficSource {
  return ANALYTICS_SOURCES.some((source) => source === value);
}

const PAGES = new Map<string, typeof ANALYTICS_PAGES[number]>([
  ['/', 'home'], ['/shop', 'shop'], ['/cart', 'bag'], ['/checkout', 'checkout'],
  ['/track-order', 'tracking'], ['/about', 'story'],
]);

export function analyticsPage(path: string) {
  if (path.startsWith('/product/')) return 'product';
  if (path.startsWith('/order-confirmation/')) return 'receipt';
  return PAGES.get(path);
}

export function classifyTraffic(url: URL, referrer: string): TrafficSource {
  const source = url.searchParams.get('utm_source')?.trim().toLowerCase();
  if (isTrafficSource(source)) return source;
  try {
    const previous = new URL(referrer);
    if (previous.origin === url.origin) return 'direct';
    const host = previous.hostname;
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
    if (host === 'google.com' || host.endsWith('.google.com') || host === 'google.com.pk' || host.endsWith('.google.com.pk')) return 'google';
    return 'referral';
  } catch {
    return 'direct';
  }
}

export type AnalyticsSummary = {
  visits: number;
  pageViews: number;
  shopClicks: number;
  productClicks: number;
  addsToBag: number;
  checkoutVisits: number;
  orders: number;
  sources: { source: string; campaign: string; visits: number }[];
};
