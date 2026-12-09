"use client";

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { Check, Truck, Calendar, Banknote } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Order } from '@/lib/types';
import { formatPKR } from '@/lib/utils';
import { OrderTotals } from '@/components/order/OrderTotals';
import { formatSize } from '@/lib/product-display';

export default function OrderConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Order not found');
        return res.json();
      })
      .then((data) => {
        setOrder(data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <Shell>
        <div className="mx-auto max-w-3xl h-96 rounded-[32px] bg-sand animate-pulse" />
      </Shell>
    );
  }

  if (!order) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl card-soft text-center px-6 py-20">
          <p className="t-h2">We couldn&rsquo;t find that order.</p>
          <p className="mt-3 text-ink-soft">Check the tracking code and try again.</p>
          <Link href="/track-order" className="btn-dark btn-sm mt-8">Track an order</Link>
        </div>
      </Shell>
    );
  }

  const items = order.items || [];

  return (
    <Shell>
      <div className="mx-auto max-w-3xl">
        <section className="velvet-bg rounded-[32px] md:rounded-[40px] text-white text-center px-6 py-12 md:py-16">
          <span className="mx-auto w-16 h-16 rounded-full bg-white text-velvet flex items-center justify-center">
            <Check className="w-7 h-7" />
          </span>
          <h1 className="t-h1 mt-6">
            Thank you, <span className="t-script text-rose text-[1.1em]">{order.customerName?.split(' ')[0] || 'friend'}</span>
          </h1>
          <p className="mt-3 text-white/75">We&rsquo;ve received your order and will call you shortly to confirm it.</p>
          <div className="mt-7 inline-flex glass rounded-full h-12 px-5 items-center gap-3">
            <span className="text-white/60 text-sm">Tracking code</span>
            <code className="font-mono tracking-wider">{order.id}</code>
          </div>
        </section>

        <div className="mt-4 md:mt-6 card-soft p-6 md:p-8">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-sand/70 px-4 py-3.5">
              <dt className="text-sm text-ink-soft flex items-center gap-1.5"><Truck className="w-4 h-4" /> Delivering to</dt>
              <dd className="font-semibold mt-1">{order.customerName}</dd>
              <dd className="text-sm text-ink-soft">{order.address ? `${order.address}, ${order.city}` : order.city}</dd>
            </div>
            <div className="rounded-2xl bg-sand/70 px-4 py-3.5">
              <dt className="text-sm text-ink-soft flex items-center gap-1.5"><Calendar className="w-4 h-4" /> Placed on</dt>
              <dd className="font-semibold mt-1">
                {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
              </dd>
              <dd className="text-sm text-ink-soft capitalize">{order.status.replace(/_/g, ' ')}</dd>
            </div>
            <div className="rounded-2xl bg-sand/70 px-4 py-3.5">
              <dt className="text-sm text-ink-soft flex items-center gap-1.5"><Banknote className="w-4 h-4" /> Payment</dt>
              <dd className="font-semibold mt-1">Cash on delivery</dd>
              <dd className="text-sm text-ink-soft">Pay when it arrives</dd>
            </div>
          </dl>

          <h2 className="t-h2 mt-8">Items</h2>
          <ul className="mt-3 divide-y divide-ink/[0.07]">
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

          <div className="mt-4 pt-4 border-t border-ink/10">
            <OrderTotals order={order} totalLabel="Total, cash on delivery" />
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <Link href="/track-order" className="btn-outline">Track this order</Link>
          <Link href="/shop" className="btn-dark">Continue shopping</Link>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="px-3 md:px-6 pt-6 md:pt-10 pb-20 md:pb-28 flex-1">{children}</main>
      <Footer />
    </div>
  );
}
