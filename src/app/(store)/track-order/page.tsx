"use client";

import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BRAND_IMAGES } from '@/lib/brand-images';
import { cn } from '@/lib/utils';
import {
  Search,
  Loader2,
  CheckCircle2,
  Truck,
  PhoneCall,
  Clock,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import type { Order, OrderStatus } from '@/lib/types';
import { formatPKR } from '@/lib/utils';
import { OrderTotals } from '@/components/order/OrderTotals';
import { formatSize } from '@/lib/product-display';

import { TRACKING_ID_RE } from '@/lib/validation';

const STATUS_META: Record<
  OrderStatus,
  { label: string; tone: string; icon: typeof Clock; description: string }
> = {
  pending: {
    label: 'Pending',
    tone: 'bg-amber-50 text-amber-800',
    icon: Clock,
    description: 'We have received your order and will reach out to confirm shortly.',
  },
  confirmed_via_call: {
    label: 'Confirmed',
    tone: 'bg-sky-50 text-sky-800',
    icon: PhoneCall,
    description: 'Your order has been confirmed and is being prepared.',
  },
  shipped: {
    label: 'Shipped',
    tone: 'bg-violet-50 text-violet-800',
    icon: Truck,
    description: 'Your order is on its way to you.',
  },
  delivered: {
    label: 'Delivered',
    tone: 'bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
    description: 'Your order has been delivered. Thank you for choosing Aroma Affaire.',
  },
  returned: {
    label: 'Returned',
    tone: 'bg-orange-50 text-orange-800',
    icon: RotateCcw,
    description: 'This order has been returned.',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'bg-blush text-velvet',
    icon: XCircle,
    description: 'This order was cancelled.',
  },
};

export default function TrackOrderPage() {
  const [trackingId, setTrackingId] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    if (code && TRACKING_ID_RE.test(code)) setTrackingId(code.toUpperCase());
  }, []);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    // Codes are upper-case; accept what people paste or type (spaces, lower case, no prefix).
    const raw = trackingId.trim().toUpperCase().replace(/\s+/g, '');
    const id = raw.startsWith('ORD-') ? raw : `ORD-${raw.replace(/^ORD/, '')}`;
    setError(null);
    setOrder(null);
    setSearched(true);

    if (!TRACKING_ID_RE.test(id)) {
      setError('That doesn\u2019t look right. Tracking IDs start with "ORD-" followed by letters and numbers.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`);
      if (res.status === 404) {
        setError('We couldn\u2019t find an order with that tracking ID. Double-check the ID and try again.');
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Something went wrong. Please try again.');
      }
      const data: Order = await res.json();
      setOrder(data);
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col">
      <main className="px-3 md:px-6 flex-1">
        <div className="mx-auto max-w-[1320px] pt-3 md:pt-5 pb-20 md:pb-28">
          <section className="relative rounded-[32px] md:rounded-[40px] overflow-hidden velvet-bg isolate">
            <Image src={BRAND_IMAGES.heroShadow} alt="" fill sizes="100vw" className="object-cover opacity-25 mix-blend-luminosity -z-10" aria-hidden="true" />
            <div className="px-5 py-14 md:px-14 md:py-20 max-w-2xl mx-auto text-center text-white">
              <p className="t-label text-rose">Order tracking</p>
              <h1 className="t-display mt-4">
                Where is my <span className="t-script text-rose text-[1.1em]">order?</span>
              </h1>
              <p className="mt-5 text-white/75 text-[1.05rem]">
                Paste the tracking code you received at checkout. It starts with <span className="font-mono text-white">ORD-</span>.
              </p>

              <form onSubmit={handleLookup} className="mt-8 glass rounded-full p-2 flex items-center gap-2">
                <label htmlFor="trackingId" className="sr-only">Tracking code</label>
                <Search className="w-5 h-5 ml-3 text-white/70 shrink-0" />
                <input
                  id="trackingId"
                  value={trackingId}
                  onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
                  placeholder="ORD-XXXXXXXXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 min-w-0 bg-transparent outline-none text-white placeholder:text-white/45 font-mono uppercase tracking-wider text-base md:text-lg"
                />
                <button
                  type="submit"
                  disabled={loading || trackingId.trim().length === 0}
                  className="btn-white h-12 px-6"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Track'}
                </button>
              </form>

              {error && (
                <p role="alert" className="mt-5 rounded-2xl bg-white/10 border border-white/15 px-5 py-3.5 text-sm text-white/90">
                  {error}
                </p>
              )}
            </div>
          </section>

          {order && <OrderStatusCard order={order} />}

          {searched && !loading && !order && !error && (
            <p className="mt-6 text-center text-ink-soft text-sm">Looking up your order&hellip;</p>
          )}

          {!order && (
            <section aria-label="Where to find your code" data-stagger className="mt-4 md:mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-5">
              {[
                { n: '1', title: 'Find your code', body: 'It was shown when you placed your order, and on your receipt page.' },
                { n: '2', title: 'Paste it above', body: 'Lower case and spaces are fine. The ORD- at the start is optional.' },
                { n: '3', title: 'See where it is', body: 'Pending, confirmed, shipped or delivered, updated as we go.' },
              ].map((s) => (
                <div key={s.n} data-reveal className="card-soft p-6 flex gap-4">
                  <span className="w-10 h-10 rounded-full bg-blush text-velvet font-semibold flex items-center justify-center shrink-0">{s.n}</span>
                  <div>
                    <h2 className="font-semibold text-lg">{s.title}</h2>
                    <p className="mt-1 text-ink-soft leading-relaxed text-[0.95rem]">{s.body}</p>
                  </div>
                </div>
              ))}
            </section>
          )}
          <p className="mt-6 text-center text-sm text-ink-soft">
            Need help with your order? <Link href="/contact" className="font-medium text-velvet underline underline-offset-4">Contact support</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}

const STEPS: OrderStatus[] = ['pending', 'confirmed_via_call', 'shipped', 'delivered'];

function OrderStatusCard({ order }: { order: Order }) {
  const meta = STATUS_META[order.status] ?? STATUS_META.pending;
  const Icon = meta.icon;
  const items = order.items ?? [];
  const stepIndex = STEPS.indexOf(order.status);

  return (
    <section className="mt-4 md:mt-6 grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 md:gap-6 items-start animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="card-soft p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-ink-soft">Tracking code</p>
            <p className="font-mono text-xl tracking-wider mt-1">{order.id}</p>
          </div>
          <span className={cn('h-10 pl-2 pr-4 rounded-full flex items-center gap-2 font-semibold text-sm', meta.tone)}>
            <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center"><Icon className="w-4 h-4" /></span>
            {meta.label}
          </span>
        </div>

        <p className="mt-5 text-ink-soft leading-relaxed">{meta.description}</p>

        {stepIndex >= 0 && (
          <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Progress">
            {STEPS.map((s, i) => (
              <li key={s} className="space-y-2">
                <div className={cn('h-1.5 rounded-full', i <= stepIndex ? 'bg-velvet' : 'bg-sand')} />
                <p className={cn('text-xs md:text-sm', i <= stepIndex ? 'text-ink font-medium' : 'text-ink-soft')}>
                  {STATUS_META[s].label}
                </p>
              </li>
            ))}
          </ol>
        )}

        <dl className="mt-8 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-sand/70 px-4 py-3.5">
            <dt className="text-sm text-ink-soft">Customer</dt>
            <dd className="font-semibold mt-0.5">{order.customerName}</dd>
            {order.city && <dd className="text-sm text-ink-soft">{order.city}</dd>}
          </div>
          <div className="rounded-2xl bg-sand/70 px-4 py-3.5">
            <dt className="text-sm text-ink-soft">Placed on</dt>
            <dd className="font-semibold mt-0.5">
              {order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                : '\u2014'}
            </dd>
            <dd className="text-sm text-ink-soft">Cash on delivery</dd>
          </div>
        </dl>
      </div>

      <aside className="card-soft p-6 md:p-7">
        <h2 className="t-h2">Items</h2>
        {items.length > 0 && (
          <ul className="mt-4 divide-y divide-ink/[0.07]">
            {items.map((item) => (
              <li key={item.id} className="py-3 flex justify-between gap-3">
                <span>
                  <span className="block font-medium">{item.name}</span>
                  <span className="block text-sm text-ink-soft">{formatSize(item.variantSize)} &times; {item.quantity}</span>
                </span>
                <span className="font-medium">{formatPKR(item.price_at_purchase * item.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 pt-4 border-t border-ink/10">
          <OrderTotals order={order} />
        </div>
        <Link href={`/order-confirmation/${order.id}`} className="btn-outline btn-sm w-full mt-6">
          View full receipt
        </Link>
      </aside>
    </section>
  );
}
