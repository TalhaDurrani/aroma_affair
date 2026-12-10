"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/hooks/use-cart';
import Image from 'next/image';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Copy, Check, Gift, Banknote, Tag, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { formatPKR } from '@/lib/utils';
import { computeTotals } from '@/lib/pricing';
import { useStoreSettings } from '@/hooks/use-store-settings';
import { useCartSync } from '@/hooks/use-cart-sync';
import { formatSize } from '@/lib/product-display';
import { trackStoreEvent } from '@/lib/analytics-client';

import type { StoreSettings } from '@/lib/types';

export default function Checkout({ initialSettings, emailReceiptsEnabled }: {
  initialSettings: StoreSettings | null;
  emailReceiptsEnabled: boolean;
}) {
  const router = useRouter();
  const { cart, total, clearCart, syncWithProducts, isLoaded } = useCart();
  const checkingBag = useCartSync(syncWithProducts, isLoaded, cart);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [receiptScheduled, setReceiptScheduled] = useState(false);
  const [copied, setCopied] = useState(false);
  const checkoutTracked = useRef(false);
  const { settings, error: settingsError, reload: reloadSettings } = useStoreSettings(initialSettings);
  const couponRevision = useRef(0);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount_percentage: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    notes: '',
    giftWrap: false,
    giftMessage: '',
  });

  // Redirect empty carts to /shop, but only after we know the cart is
  // hydrated and only when we haven't just placed an order (otherwise
  // clearCart() would bounce the user away from the success modal).
  useEffect(() => {
    if (isLoaded && cart.length === 0 && !placedOrderId) {
      router.push('/shop');
    }
  }, [isLoaded, cart.length, placedOrderId, router]);

  useEffect(() => {
    if (!isLoaded || !cart.length || checkoutTracked.current) return;
    checkoutTracked.current = true;
    trackStoreEvent('checkout_view');
  }, [cart.length, isLoaded]);

  if (!isLoaded) return null;

  // Display only: the database recalculates and charges the real total.
  const totals = settings
    ? computeTotals({
        subtotal: total,
        settings,
        couponPercentage: coupon?.discount_percentage,
        giftWrap: formData.giftWrap,
      })
    : null;

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    const revision = ++couponRevision.current;
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (revision !== couponRevision.current) return;
      if (!res.ok) {
        setCoupon(null);
        setCouponError(data.error || 'Invalid or expired coupon code.');
        return;
      }
      setCoupon(data);
      setCouponInput(data.code);
    } catch {
      if (revision === couponRevision.current) setCouponError('Could not check the coupon. Please try again.');
    } finally {
      if (revision === couponRevision.current) setCheckingCoupon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || checkingBag || checkingCoupon || isSubmitting || cart.length === 0) return;
    setIsSubmitting(true);

    try {
      const payload = {
        customerName: formData.name,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        notes: formData.notes,
        giftWrap: formData.giftWrap,
        giftMessage: formData.giftMessage,
        coupon_code: coupon?.code,
        // Only ids and quantities: the server prices the order.
        items: cart.map(item => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to place order');
      }

      const data = await res.json();
      setReceiptScheduled(data.receiptScheduled === true);
      setPlacedOrderId(data.orderId);
      clearCart();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to place order. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTrackingId = async () => {
    if (!placedOrderId) return;
    try {
      await navigator.clipboard.writeText(placedOrderId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Could not copy',
        description: 'Please select and copy the ID manually.',
      });
    }
  };

  const field = (key: 'name' | 'email' | 'phone' | 'address' | 'city' | 'notes') => ({
    id: key,
    value: formData[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData({ ...formData, [key]: e.target.value }),
    className: 'input-soft',
  });

  return (
    <div className="flex flex-col">
      <main className="px-3 md:px-6 flex-1">
        <div className="mx-auto max-w-[1320px] pt-10 md:pt-14 pb-20 md:pb-28">
          <h1 className="t-h1">Checkout</h1>
          <p className="mt-2 text-ink-soft">Enter your delivery details and review your order.</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Link href="/shipping-returns" className="text-velvet underline underline-offset-4">Shipping and returns</Link>
            <Link href="/privacy" className="text-velvet underline underline-offset-4">Privacy</Link>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-4 md:gap-6 items-start">
            <div className="space-y-4 md:space-y-6">
              <section className="card-soft p-6 md:p-8">
                <h2 className="t-h2">Delivery details</h2>
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="name" className="input-label">Full name</label>
                    <input required autoComplete="name" placeholder="Ayesha Khan" {...field('name')} />
                  </div>
                  <div>
                    <label htmlFor="phone" className="input-label">Phone number</label>
                    <input required type="tel" autoComplete="tel" placeholder="03xx xxxxxxx" {...field('phone')} />
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="email" className="input-label">Email</label>
                    <input required type="email" autoComplete="email" placeholder="you@example.com" {...field('email')} />
                    {emailReceiptsEnabled && <p className="mt-1.5 text-sm text-ink-soft">We’ll use this email for your order receipt.</p>}
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="address" className="input-label">Address</label>
                    <input required autoComplete="street-address" placeholder="House, street, area" {...field('address')} />
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="city" className="input-label">City</label>
                    <input required autoComplete="address-level2" placeholder="Lahore" {...field('city')} />
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="notes" className="input-label">
                      Delivery notes <span className="text-ink-soft font-normal">(optional)</span>
                    </label>
                    <textarea placeholder="Landmarks, a good time to call…" {...field('notes')} />
                  </div>
                </div>
              </section>

              <section className="card-soft p-6 md:p-8">
                <label htmlFor="giftWrap" className="flex items-center gap-4 cursor-pointer">
                  <span className="w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold text-lg">Gift wrapping</span>
                    <span className="block text-sm text-ink-soft">
                      Wrapped by hand, with your note inside{settings ? ` · +${formatPKR(settings.gift_wrap_fee)}` : ''}
                    </span>
                  </span>
                  <input
                    id="giftWrap"
                    type="checkbox"
                    checked={formData.giftWrap}
                    onChange={(e) => setFormData({ ...formData, giftWrap: e.target.checked })}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'relative w-14 h-8 rounded-full transition-colors shrink-0 peer-focus-visible:ring-2 peer-focus-visible:ring-velvet peer-focus-visible:ring-offset-2',
                      formData.giftWrap ? 'bg-velvet' : 'bg-sand'
                    )}
                  >
                    <span className={cn('absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow transition-transform', formData.giftWrap && 'translate-x-6')} />
                  </span>
                </label>
                {formData.giftWrap && (
                  <div className="mt-5 animate-in fade-in slide-in-from-top-2">
                    <label htmlFor="giftMessage" className="input-label">Your note</label>
                    <textarea
                      id="giftMessage"
                      placeholder="Write a few words…"
                      value={formData.giftMessage}
                      onChange={(e) => setFormData({ ...formData, giftMessage: e.target.value })}
                      className="input-soft"
                    />
                  </div>
                )}
              </section>
            </div>

            <aside className="card-soft p-6 md:p-7 lg:sticky lg:top-28">
              <h2 className="t-h2">Your order</h2>

              <ul className="mt-5 space-y-3">
                {cart.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className="relative w-14 h-16 rounded-2xl overflow-hidden bg-sand shrink-0">
                      {item.image && <Image src={item.image} alt="" fill sizes="56px" className="object-cover" />}
                      <span className="absolute -top-0 -right-0 min-w-5 h-5 px-1 rounded-full bg-ink text-white text-[11px] font-semibold flex items-center justify-center">
                        {item.quantity}
                      </span>
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{item.name}</span>
                      <span className="block text-sm text-ink-soft">{formatSize(item.size)}</span>
                    </span>
                    <span className="font-medium">{formatPKR(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                <label htmlFor="coupon" className="sr-only">Coupon code</label>
                <div className="flex items-center gap-2 rounded-full bg-sand p-1.5 pl-4">
                  <Tag className="w-4 h-4 text-ink-soft shrink-0" />
                  <input
                    id="coupon"
                    value={couponInput}
                    onChange={(e) => {
                      couponRevision.current += 1;
                      setCheckingCoupon(false);
                      setCouponInput(e.target.value.toUpperCase());
                      if (coupon) setCoupon(null);
                      setCouponError(null);
                    }}
                    placeholder="Coupon code"
                    autoComplete="off"
                    className="flex-1 min-w-0 bg-transparent outline-none uppercase placeholder:normal-case placeholder:text-ink-soft/70"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={checkingCoupon || !couponInput.trim()}
                    className="btn-dark btn-sm h-10"
                  >
                    {checkingCoupon ? '…' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="mt-2 text-sm text-destructive px-2">{couponError}</p>}
                {coupon && (
                  <p className="mt-2 text-sm text-velvet px-2">
                    {coupon.code} applied: {coupon.discount_percentage}% off your items.
                  </p>
                )}
              </div>

              {settingsError && (
                <p className="mt-4 text-sm text-destructive">
                  Could not load delivery fees. <button type="button" className="font-semibold underline" onClick={reloadSettings}>Try again</button> to see your total before ordering.
                </p>
              )}

              <dl className="mt-6 space-y-3 text-[0.95rem]">
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Subtotal</dt>
                  <dd className="font-medium">{formatPKR(total)}</dd>
                </div>
                {totals && totals.discount > 0 && (
                  <div className="flex justify-between text-velvet">
                    <dt>Discount ({coupon?.code})</dt>
                    <dd className="font-medium">-{formatPKR(totals.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Delivery</dt>
                  <dd className="font-medium">{totals ? (totals.delivery > 0 ? formatPKR(totals.delivery) : 'Free') : '…'}</dd>
                </div>
                {formData.giftWrap && (
                  <div className="flex justify-between">
                    <dt className="text-ink-soft">Gift wrapping</dt>
                    <dd className="font-medium">{totals ? formatPKR(totals.giftWrap) : '…'}</dd>
                  </div>
                )}
                <div className="flex justify-between pt-4 border-t border-ink/10 text-lg">
                  <dt className="font-semibold">Total</dt>
                  <dd className="font-semibold">{totals ? formatPKR(totals.total) : '…'}</dd>
                </div>
              </dl>

              <div className="mt-6 rounded-2xl border border-velvet/25 bg-blush/60 px-4 py-3.5 flex items-center gap-3">
                <Banknote className="w-5 h-5 text-velvet" />
                <span className="flex-1">
                  <span className="block font-semibold">Cash on delivery</span>
                  <span className="block text-sm text-ink-soft">We call to confirm before we ship.</span>
                </span>
                <span className="w-5 h-5 rounded-full border-[5px] border-velvet bg-white" aria-hidden="true" />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !settings || checkingBag || checkingCoupon}
                className="btn-dark w-full mt-6 h-[3.75rem] text-base"
              >
                {isSubmitting ? 'Placing your order…' : `Place order${totals ? ` · ${formatPKR(totals.total)}` : ''}`}
              </button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-soft">
                <Lock className="w-3 h-3" /> Prices are confirmed by our system when you order.
              </p>
            </aside>
          </form>
        </div>
      </main>

      {/* Order placed: hand over the tracking code */}
      <Dialog
        open={Boolean(placedOrderId)}
        // Force the user to dismiss intentionally: the tracking code
        // matters and a stray click must not lose it.
        onOpenChange={(open) => {
          if (!open && placedOrderId) {
            router.push(`/order-confirmation/${placedOrderId}`);
          }
        }}
      >
        <DialogContent
          className="max-w-md rounded-[32px] border-0 bg-white p-0 overflow-hidden"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          {placedOrderId && (
            <div>
              <div className="velvet-bg text-white px-7 pt-9 pb-8 text-center">
                <span className="mx-auto w-14 h-14 rounded-full bg-white text-velvet flex items-center justify-center">
                  <Check className="w-6 h-6" />
                </span>
                <DialogHeader className="mt-5 space-y-2">
                  <DialogTitle className="t-h2 text-center text-white">Order placed</DialogTitle>
                  <DialogDescription className="text-center text-white/75">
                    {receiptScheduled
                      ? 'Thank you. We’re preparing your email receipt. You can also save your tracking code below.'
                      : 'Thank you. Save your tracking code below to check your order.'}
                  </DialogDescription>
                </DialogHeader>
              </div>

              <div className="p-6 md:p-7 space-y-5">
                <div>
                  <p className="text-sm font-medium text-ink-soft">Your tracking code</p>
                  <div className="mt-2 rounded-full bg-sand p-1.5 pl-5 flex items-center justify-between gap-2">
                    <code className="font-mono text-lg tracking-wider truncate">{placedOrderId}</code>
                    <button
                      type="button"
                      onClick={handleCopyTrackingId}
                      className={cn('btn-sm btn', copied ? 'bg-velvet text-white' : 'bg-ink text-white')}
                      aria-label="Copy tracking code"
                    >
                      {copied ? <><Check className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}
                    </button>
                  </div>
                  <p className="mt-3 text-sm text-ink-soft leading-relaxed">
                    Save this code. Paste it on{' '}
                    <Link href="/track-order" className="text-velvet font-medium underline underline-offset-2">
                      Track Order
                    </Link>{' '}
                    any time to see where your parcel is.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Link href={`/track-order?code=${encodeURIComponent(placedOrderId)}`} className="btn-outline btn-sm h-12">Track order</Link>
                  <Link href={`/order-confirmation/${placedOrderId}`} className="btn-dark btn-sm h-12">View order</Link>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
