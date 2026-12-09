"use client";

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Search,
  Package,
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

const TRACKING_ID_RE = /^ORD-[A-Z0-9]{6,20}$/;

const STATUS_META: Record<
  OrderStatus,
  { label: string; tone: string; icon: typeof Clock; description: string }
> = {
  pending: {
    label: 'Pending',
    tone: 'text-yellow-500 border-yellow-500/30 bg-yellow-500/5',
    icon: Clock,
    description: 'We have received your order and will reach out to confirm shortly.',
  },
  confirmed_via_call: {
    label: 'Confirmed',
    tone: 'text-blue-500 border-blue-500/30 bg-blue-500/5',
    icon: PhoneCall,
    description: 'Your order has been confirmed and is being prepared.',
  },
  shipped: {
    label: 'Shipped',
    tone: 'text-purple-500 border-purple-500/30 bg-purple-500/5',
    icon: Truck,
    description: 'Your order is on its way to you.',
  },
  delivered: {
    label: 'Delivered',
    tone: 'text-green-500 border-green-500/30 bg-green-500/5',
    icon: CheckCircle2,
    description: 'Your order has been delivered. Thank you for choosing Aroma Affaire.',
  },
  returned: {
    label: 'Returned',
    tone: 'text-orange-500 border-orange-500/30 bg-orange-500/5',
    icon: RotateCcw,
    description: 'This order has been returned.',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'text-red-500 border-red-500/30 bg-red-500/5',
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
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-32 max-w-3xl flex-1">
        <header className="text-center space-y-4 mb-12">
          <div className="w-12 h-px bg-primary mx-auto" />
          <p className="text-[10px] font-bold tracking-[0.5em] uppercase text-primary">
            Order Tracking
          </p>
          <h1 className="text-4xl md:text-5xl font-headline font-bold tracking-tight">
            Where Is My Order?
          </h1>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            Enter the tracking ID you received at checkout. It begins with{' '}
            <span className="font-mono text-primary">ORD-</span>.
          </p>
        </header>

        <Card className="rounded-none border border-primary/10 bg-card">
          <CardContent className="p-8">
            <form onSubmit={handleLookup} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="trackingId"
                  className="text-[10px] uppercase font-bold tracking-widest"
                >
                  Tracking ID
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="trackingId"
                    value={trackingId}
                    onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
                    placeholder="ORD-XXXXXXXXX"
                    autoComplete="off"
                    spellCheck={false}
                    autoFocus
                    className="rounded-none h-12 font-mono uppercase tracking-wider"
                  />
                  <Button
                    type="submit"
                    disabled={loading || trackingId.trim().length === 0}
                    className="h-12 rounded-none uppercase tracking-widest font-bold text-xs px-6"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Search className="w-4 h-4 mr-2" /> Track
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        {error && (
          <div className="mt-6 p-4 border border-destructive/30 bg-destructive/5 text-sm text-destructive">
            {error}
          </div>
        )}

        {order && <OrderStatusCard order={order} />}

        {searched && !loading && !order && !error && (
          <div className="mt-6 p-4 text-center text-muted-foreground text-sm">
            Looking up your order&hellip;
          </div>
        )}
      </main>
    </div>
  );
}

function OrderStatusCard({ order }: { order: Order }) {
  const meta = STATUS_META[order.status] ?? STATUS_META.pending;
  const Icon = meta.icon;
  const items = order.items ?? [];

  return (
    <Card className="rounded-none border border-primary/10 bg-card mt-8 animate-in fade-in slide-in-from-top-2 duration-500">
      <CardContent className="p-8 space-y-8">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
              Tracking ID
            </p>
            <p className="font-mono text-lg tracking-wider">{order.id}</p>
          </div>
          <div
            className={`flex items-center gap-2 px-4 py-2 border text-xs font-bold uppercase tracking-widest ${meta.tone}`}
          >
            <Icon className="w-4 h-4" />
            {meta.label}
          </div>
        </div>

        <div className="p-4 bg-secondary/10 border border-primary/5 text-sm text-muted-foreground">
          {meta.description}
        </div>

        <Separator />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
              Customer
            </p>
            <p className="font-bold">{order.customerName}</p>
            {order.city && (
              <p className="text-muted-foreground">{order.city}</p>
            )}
          </div>
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
              Placed On
            </p>
            <p>
              {order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : '\u2014'}
            </p>
            <p className="text-muted-foreground">
              Payment: <span className="font-bold">{order.payment_method}</span>
            </p>
          </div>
        </div>

        {items.length > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                Items
              </p>
              <div className="divide-y divide-primary/5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex justify-between items-center text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <Package className="w-4 h-4 text-primary/60" />
                      <div>
                        <p className="font-bold">{item.name}</p>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">
                          {item.variantSize} &times; {item.quantity}
                        </p>
                      </div>
                    </div>
                    <p className="font-bold">
                      {formatPKR(item.price_at_purchase * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        <OrderTotals order={order} />

        <div className="flex justify-end">
          <Link href={`/order-confirmation/${order.id}`}>
            <Button
              variant="outline"
              className="rounded-none uppercase tracking-widest text-[10px] font-bold h-10 border-primary/30"
            >
              View Full Receipt
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
