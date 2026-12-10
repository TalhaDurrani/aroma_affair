"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Phone, Mail, MapPin, Gift, MessageSquareText, ChevronLeft, ChevronRight, Receipt, ArrowRight, Download } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { Order, OrderStatus } from '@/lib/types';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { OrderTotals } from '@/components/order/OrderTotals';
import { formatPKR, cn } from '@/lib/utils';
import { GlassSelect } from '@/components/ui/glass-select';
import { AdminHeader } from '@/components/admin/AdminShell';
import { CashPayment } from '@/components/admin/CashPayment';
import { SendOrderReceipt } from '@/components/admin/SendOrderReceipt';
import { STATUS, STATUS_OPTIONS, STATUS_ORDER, NEXT_STEP, StatusPill, shortDate } from '@/components/admin/status';
import { formatSize } from '@/lib/product-display';

const PAGE_SIZE = 25;

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={null}>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const statusParam = params.get('status');
  const statusFilter: OrderStatus | 'All' =
    statusParam && (STATUS_ORDER as string[]).includes(statusParam) ? (statusParam as OrderStatus) : 'All';

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Order | null>(null);
  const detailsRequest = useRef(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const setFilter = (s: OrderStatus | 'All') => {
    const q = new URLSearchParams(params.toString());
    if (s === 'All') q.delete('status');
    else q.set('status', s);
    q.delete('open');
    setPage(1);
    router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const filterQuery = statusFilter !== 'All' ? `&status=${statusFilter}` : '';
    fetch(`/api/orders?page=${page}&pageSize=${PAGE_SIZE}${filterQuery}`, { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load orders');
        const data = await res.json();
        if (controller.signal.aborted) return;
        setOrders(data.orders);
        setTotalCount(data.total);
        const lastPage = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
        if (page > lastPage) setPage(lastPage);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          toast({ variant: 'destructive', title: 'Could not load orders', description: 'Please refresh the page.' });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, statusFilter, reload]);

  const openOrder = useCallback(async (order: Pick<Order, 'id'> & Partial<Order>) => {
    const request = ++detailsRequest.current;
    if (order.customerName) setSelected(order as Order);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load order details');
      const details = await res.json();
      if (request === detailsRequest.current) setSelected(details);
    } catch (e) {
      if (request === detailsRequest.current) {
        toast({ variant: 'destructive', title: 'Could not load order details', description: 'Open the order again to retry.' });
      }
    }
  }, []);

  // Deep link from the overview: /admin/orders?open=ORD-...
  const openParam = params.get('open');
  useEffect(() => {
    if (openParam) openOrder({ id: openParam });
  }, [openParam, openOrder]);

  const closeOrder = () => {
    detailsRequest.current += 1;
    setSelected(null);
    if (openParam) {
      const q = new URLSearchParams(params.toString());
      q.delete('open');
      router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
    }
  };

  const updateStatus = async (orderId: string, next: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not update the status.');
      }
      toast({ title: `Marked ${STATUS[next].label.toLowerCase()}`, description: orderId });
      setOrders((list) => list.flatMap((order) => {
        if (order.id !== orderId) return [order];
        return statusFilter === 'All' || statusFilter === next ? [{ ...order, status: next }] : [];
      }));
      setReload((value) => value + 1);
      setSelected((s) => (s?.id === orderId ? { ...s, status: next } : s));
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Not saved', description: error.message });
    } finally {
      setUpdatingId(null);
    }
  };

  const pages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const updateCash = (orderId: string, cashReceivedAt: string | null) => {
    setOrders((list) => list.map((order) => order.id === orderId ? { ...order, cashReceivedAt } : order));
  };

  return (
    <>
      <AdminHeader
        eyebrow="Orders"
        title={<>Orders <span className="t-script text-velvet text-[1.1em]">to fulfil</span></>}
        description={`${totalCount} ${statusFilter === 'All' ? 'in total' : STATUS[statusFilter].label.toLowerCase()}. Tap an order to see the customer, address and items.`}
        actions={
          <a href="/api/admin/orders/cash-export" className="btn-outline btn-sm" download>
            <Download className="w-4 h-4" aria-hidden="true" /> Export cash CSV
          </a>
        }
      />

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 md:mx-0 md:px-0 pb-1">
        {(['All', ...STATUS_ORDER] as const).map((s) => (
          <button key={s} type="button" aria-pressed={statusFilter === s} onClick={() => setFilter(s)} className="chip">
            {s !== 'All' && <span className={cn('w-2 h-2 rounded-full', STATUS[s].dot)} aria-hidden="true" />}
            {s === 'All' ? 'All orders' : STATUS[s].label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[4.5rem] rounded-3xl bg-sand animate-pulse" />)}
          </div>
        ) : orders.length === 0 ? (
          <div className="card-soft text-center px-6 py-16">
            <span className="mx-auto w-14 h-14 rounded-full bg-blush text-velvet flex items-center justify-center"><Receipt className="w-6 h-6" /></span>
            <p className="font-semibold text-lg mt-4">{statusFilter === 'All' ? 'No orders yet' : `Nothing ${STATUS[statusFilter].label.toLowerCase()}`}</p>
            <p className="text-ink-soft mt-1">{statusFilter === 'All' ? 'They will appear here as soon as a customer checks out.' : 'Try another filter.'}</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block card-soft p-2">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-ink-soft">
                    <th className="font-medium px-4 py-3">Customer</th>
                    <th className="font-medium px-4 py-3">Order</th>
                    <th className="font-medium px-4 py-3">Date</th>
                    <th className="font-medium px-4 py-3 text-right">Total</th>
                    <th className="font-medium px-4 py-3">Status</th>
                    <th className="px-4 py-3"><span className="sr-only">Next step</span></th>
                  </tr>
                </thead>
                <tbody data-stagger>
                  {orders.map((o) => {
                    const next = NEXT_STEP[o.status];
                    return (
                      <tr
                        key={o.id}
                        data-reveal
                        onClick={() => openOrder(o)}
                        className="cursor-pointer [&>td]:transition-colors hover:[&>td]:bg-sand/60 [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl"
                      >
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); void openOrder(o); }}
                            aria-label={`Open order for ${o.customerName}`}
                            className="flex items-center gap-3 rounded-xl text-left"
                          >
                            <span className="w-10 h-10 rounded-full bg-blush text-velvet font-semibold flex items-center justify-center shrink-0">
                              {o.customerName?.[0]?.toUpperCase() ?? '?'}
                            </span>
                            <span>
                              <span className="block font-medium">{o.customerName}</span>
                              <span className="block text-xs text-ink-soft">{o.city}{o.phone && ` · ${o.phone}`}{o.giftWrap && ' · gift wrap'}</span>
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[13px] text-ink-soft">{o.id}</td>
                        <td className="px-4 py-3.5 text-sm">{shortDate(o.createdAt)}</td>
                        <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                          {formatPKR(o.totalAmount)}
                          <CashStatus order={o} />
                        </td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <GlassSelect
                            variant="compact"
                            ariaLabel={`Status for order ${o.id}`}
                            value={o.status}
                            disabled={updatingId === o.id}
                            onValueChange={(st) => updateStatus(o.id, st)}
                            options={STATUS_OPTIONS}
                            className="w-[9.5rem]"
                          />
                        </td>
                        <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          {next && (
                            <button
                              type="button"
                              disabled={updatingId === o.id}
                              onClick={() => updateStatus(o.id, next.to)}
                              className="btn-outline btn-sm h-9 px-4 text-[13px]"
                            >
                              {next.label}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Phone and tablet cards */}
            <ul data-stagger className="lg:hidden space-y-2.5">
              {orders.map((o) => (
                <li key={o.id} data-reveal>
                  <button type="button" onClick={() => openOrder(o)} className="w-full text-left card-soft p-4 flex items-center gap-3 active:scale-[0.99] transition-transform">
                    <span className="w-11 h-11 rounded-full bg-blush text-velvet font-semibold flex items-center justify-center shrink-0">
                      {o.customerName?.[0]?.toUpperCase() ?? '?'}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{o.customerName}</span>
                      <span className="block text-xs text-ink-soft">{o.city} · {shortDate(o.createdAt)}</span>
                      <StatusPill status={o.status} className="mt-1.5 h-6 px-2.5 text-[11px]" />
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold tabular-nums">{formatPKR(o.totalAmount)}</span>
                      <CashStatus order={o} />
                      <ArrowRight className="w-4 h-4 text-ink-soft ml-auto mt-2" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {pages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" className="icon-btn bg-white disabled:opacity-40">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-ink-soft">Page {page} of {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="icon-btn bg-white disabled:opacity-40">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && closeOrder()}>
        <SheetContent className="w-full sm:max-w-[34rem] p-0 border-0 bg-background sm:rounded-l-[32px] overflow-y-auto">
          {selected && (
            <OrderDrawer
              order={selected}
              updating={updatingId === selected.id}
              onStatus={(status) => updateStatus(selected.id, status)}
              onCashChange={updateCash}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function CashStatus({ order }: { order: Order }) {
  const label = order.cashReceivedAt ? 'Cash received' : order.status === 'delivered' && order.totalAmount > 0 ? 'Cash unrecorded' : null;
  return label && <span className="block whitespace-nowrap text-xs font-normal text-ink-soft">{label}</span>;
}

function OrderDrawer({
  order, updating, onStatus, onCashChange,
}: {
  order: Order;
  updating: boolean;
  onStatus: (status: OrderStatus) => void;
  onCashChange: (orderId: string, collectedAt: string | null) => void;
}) {
  const next = NEXT_STEP[order.status];
  const phoneDigits = order.phone?.replace(/[^\d+]/g, '');
  return (
    <div className="pb-10">
      <div className="velvet-bg text-white px-6 pt-8 pb-7 sm:rounded-tl-[32px]">
        <p className="text-sm text-white/60 font-mono">{order.id}</p>
        <SheetTitle className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-white mt-1">{order.customerName}</SheetTitle>
        <SheetDescription className="text-white/70 mt-1">
          Placed {order.createdAt ? new Date(order.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''}
        </SheetDescription>

        <div className="mt-6 flex flex-wrap gap-2">
          {phoneDigits && (
            <a href={`tel:${phoneDigits}`} className="btn-white btn-sm h-11"><Phone className="w-4 h-4" /> Call</a>
          )}
          {order.email && (
            <a href={`mailto:${order.email}`} className="btn btn-sm h-11 glass text-white"><Mail className="w-4 h-4" /> Email</a>
          )}
        </div>
      </div>

      <div className="px-5 sm:px-6 mt-5 space-y-4">
        {/* Status */}
        <section className="card-soft p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-ink-soft">Status</p>
              <p className="text-xs text-ink-soft/80 mt-0.5">{STATUS[order.status].hint}</p>
            </div>
            <GlassSelect
              variant="compact"
              ariaLabel="Change status"
              value={order.status}
              disabled={updating}
              onValueChange={onStatus}
              options={STATUS_OPTIONS}
              align="end"
              className="w-[10rem]"
            />
          </div>
          {next && (
            <button type="button" disabled={updating} onClick={() => onStatus(next.to)} className="btn-dark w-full h-12 mt-4">
              {updating ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{next.label} <ArrowRight className="w-4 h-4" /></>}
            </button>
          )}
        </section>

        <CashPayment key={order.id} order={order} updatingStatus={updating} onChange={onCashChange} />

        {/* Delivery */}
        <section className="card-soft p-5 space-y-3">
          <h3 className="font-semibold">Customer details</h3>
          <p className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0"><MapPin className="w-4 h-4" /></span>
            <span className="pt-1.5">{order.address}<br />{[order.city, order.postal_code, 'Pakistan'].filter(Boolean).join(', ')}</span>
          </p>
          <p className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0"><Phone className="w-4 h-4" /></span>
            <a href={`tel:${phoneDigits}`} className="font-medium hover:underline">{order.phone}</a>
          </p>
          {order.email && (
            <p className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0"><Mail className="w-4 h-4" /></span>
              <a href={`mailto:${order.email}`} className="min-w-0 break-all font-medium hover:underline">{order.email}</a>
            </p>
          )}
          {order.notes && (
            <p className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0"><MessageSquareText className="w-4 h-4" /></span>
              <span className="pt-1.5 text-ink-soft">{order.notes}</span>
            </p>
          )}
          <SendOrderReceipt key={order.id} orderId={order.id} />
        </section>

        {order.giftWrap && (
          <section className="rounded-[28px] bg-blush p-5">
            <p className="font-semibold text-velvet flex items-center gap-2"><Gift className="w-4 h-4" /> Gift wrap this order</p>
            {order.giftMessage && <p className="mt-2 t-script text-xl text-velvet-deep">&ldquo;{order.giftMessage}&rdquo;</p>}
          </section>
        )}

        {/* Items */}
        <section className="card-soft p-5">
          <h3 className="font-semibold">Items</h3>
          {!order.items ? (
            <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-ink-soft" /></div>
          ) : (
            <ul className="mt-2 divide-y divide-ink/[0.07]">
              {order.items.map((item) => (
                <li key={item.id} className="py-3 flex justify-between gap-3">
                  <span>
                    <span className="block font-medium">{item.name}</span>
                    <span className="block text-sm text-ink-soft">{formatSize(item.variantSize)} &times; {item.quantity}</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatPKR(item.price_at_purchase * item.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 pt-4 border-t border-ink/10">
            <OrderTotals order={order} totalLabel="Order total" />
          </div>
        </section>
      </div>
    </div>
  );
}
