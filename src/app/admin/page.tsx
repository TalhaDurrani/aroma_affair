"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Banknote, PhoneCall, PackageOpen, AlertTriangle, Plus, Receipt, FlaskConical } from 'lucide-react';
import type { Order, Product } from '@/lib/types';
import { formatPKR, cn } from '@/lib/utils';
import { AdminHeader } from '@/components/admin/AdminShell';
import { StatusPill, shortDate } from '@/components/admin/status';

// A size counts as low on stock at or below this many units.
const LOW_STOCK_UNITS = 3;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/orders?pageSize=50').then((res) => res.json()),
      fetch('/api/admin/products').then((res) => res.json()),
    ])
      .then(([ordersData, productsData]) => {
        if (ordersData && Array.isArray(ordersData.orders)) setOrders(ordersData.orders);
        if (Array.isArray(productsData)) setProducts(productsData);
      })
      .catch((err) => console.error('Failed to load admin stats:', err))
      .finally(() => setLoading(false));
  }, []);

  // Cancelled and returned orders bring in no money.
  const revenue = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
    .reduce((acc, o) => acc + o.totalAmount, 0);
  const toCall = orders.filter((o) => o.status === 'pending');
  const toShip = orders.filter((o) => o.status === 'confirmed_via_call');
  const lowStock = products
    .filter((p) => p.is_active)
    .flatMap((p) => p.variants.filter((v) => v.is_active && v.stock <= LOW_STOCK_UNITS).map((v) => ({ p, v })));
  const live = products.filter((p) => p.is_active).length;

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <AdminHeader
        eyebrow={today}
        title={<>{greeting()}<span className="t-script text-velvet text-[1.1em]">.</span></>}
        description="Here's what needs you today."
        actions={
          <>
            <Link href="/admin/products?new=1" className="btn-dark btn-sm"><Plus className="w-4 h-4" /> Add a fragrance</Link>
            <Link href="/admin/orders" className="btn-outline btn-sm">All orders</Link>
          </>
        }
      />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-36 rounded-[28px] bg-sand animate-pulse" />)}
        </div>
      ) : (
        <>
          {/* Figures */}
          <section data-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <div data-reveal className="col-span-2 lg:col-span-1 velvet-bg text-white rounded-[28px] p-6 flex flex-col justify-between min-h-[9.5rem]">
              <span className="w-10 h-10 rounded-full glass flex items-center justify-center"><Banknote className="w-5 h-5" /></span>
              <div>
                <p className="text-sm text-white/70">Revenue, last {orders.length} orders</p>
                <p className="text-3xl font-semibold tracking-tight mt-1">{formatPKR(revenue)}</p>
              </div>
            </div>
            <Stat href="/admin/orders?status=pending" icon={PhoneCall} label="To call" value={toCall.length} note="New orders to confirm" urgent={toCall.length > 0} />
            <Stat href="/admin/orders?status=confirmed_via_call" icon={PackageOpen} label="To ship" value={toShip.length} note="Confirmed, not yet sent" />
            <Stat href="/admin/products?filter=low" icon={AlertTriangle} label="Low stock" value={lowStock.length} note={`Sizes with ${LOW_STOCK_UNITS} or fewer`} urgent={lowStock.length > 0} className="col-span-2 lg:col-span-1" />
          </section>

          <div className="mt-4 md:mt-6 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4 md:gap-6 items-start">
            {/* Recent orders */}
            <section data-reveal className="card-soft p-2">
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <h2 className="text-lg font-semibold flex items-center gap-2"><Receipt className="w-4 h-4 text-velvet" /> Latest orders</h2>
                <Link href="/admin/orders" className="text-sm font-medium text-velvet inline-flex items-center gap-1 hover:gap-2 transition-all">
                  See all <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
              {orders.length === 0 ? (
                <Empty icon={Receipt} title="No orders yet" body="New orders show up here the moment they're placed." />
              ) : (
                <ul className="divide-y divide-ink/[0.06]">
                  {orders.slice(0, 6).map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/orders?open=${o.id}`} className="flex items-center gap-3 px-4 py-3.5 rounded-2xl hover:bg-sand/60 transition-colors">
                        <span className="w-10 h-10 rounded-full bg-blush text-velvet font-semibold flex items-center justify-center shrink-0">
                          {o.customerName?.[0]?.toUpperCase() ?? '?'}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-medium truncate">{o.customerName}</span>
                          <span className="block text-xs text-ink-soft">{o.city} · {shortDate(o.createdAt)}</span>
                        </span>
                        <StatusPill status={o.status} className="hidden sm:inline-flex" />
                        <span className="font-semibold tabular-nums w-24 text-right">{formatPKR(o.totalAmount)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Stock */}
            <section data-reveal className="card-soft p-2">
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <h2 className="text-lg font-semibold flex items-center gap-2"><FlaskConical className="w-4 h-4 text-velvet" /> Stock</h2>
                <span className="text-sm text-ink-soft">{live} live · {products.length} total</span>
              </div>
              {products.length === 0 ? (
                <Empty
                  icon={FlaskConical}
                  title="No fragrances yet"
                  body="Add your first one and it appears in the shop straight away."
                  action={<Link href="/admin/products?new=1" className="btn-dark btn-sm mt-5"><Plus className="w-4 h-4" /> Add a fragrance</Link>}
                />
              ) : (
                <ul className="divide-y divide-ink/[0.06]">
                  {products.slice(0, 7).map((p) => {
                    const units = p.variants.reduce((a, v) => a + v.stock, 0);
                    const low = p.variants.some((v) => v.is_active && v.stock <= LOW_STOCK_UNITS);
                    return (
                      <li key={p.id}>
                        <Link href={`/admin/products?edit=${p.id}`} className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-sand/60 transition-colors">
                          <span className="relative w-11 h-11 rounded-2xl overflow-hidden bg-sand shrink-0">
                            {p.images?.[0] && <Image src={p.images[0]} alt="" fill sizes="44px" className="object-cover" unoptimized />}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-medium truncate">{p.name}</span>
                            <span className="block text-xs text-ink-soft">{p.is_active ? `${p.variants.length} sizes` : 'Hidden from the shop'}</span>
                          </span>
                          <span className={cn('text-sm font-semibold tabular-nums', low ? 'text-velvet' : 'text-ink')}>
                            {units} <span className="font-normal text-ink-soft">units</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

function Stat({
  href, icon: Icon, label, value, note, urgent, className,
}: { href: string; icon: typeof Banknote; label: string; value: number; note: string; urgent?: boolean; className?: string }) {
  return (
    <Link data-reveal href={href} className={cn('group card-soft lift p-5 md:p-6 flex flex-col justify-between min-h-[9.5rem]', className)}>
      <div className="flex items-center justify-between">
        <span className={cn('w-10 h-10 rounded-full flex items-center justify-center', urgent ? 'bg-velvet text-white' : 'bg-blush text-velvet')}>
          <Icon className="w-[1.1rem] h-[1.1rem]" />
        </span>
        <ArrowUpRight className="w-4 h-4 text-ink-soft transition-transform group-hover:rotate-45" />
      </div>
      <div>
        <p className="text-3xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm font-medium mt-0.5">{label}</p>
        <p className="text-xs text-ink-soft">{note}</p>
      </div>
    </Link>
  );
}

function Empty({ icon: Icon, title, body, action }: { icon: typeof Banknote; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="text-center px-6 py-12">
      <span className="mx-auto w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center"><Icon className="w-5 h-5" /></span>
      <p className="font-semibold mt-4">{title}</p>
      <p className="text-sm text-ink-soft mt-1 max-w-xs mx-auto">{body}</p>
      {action}
    </div>
  );
}
