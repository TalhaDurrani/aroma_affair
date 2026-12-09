"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { useCart } from '@/hooks/use-cart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Copy, Check, CheckCircle2, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { formatPKR } from '@/lib/utils';
import { computeTotals } from '@/lib/pricing';
import { useStoreSettings } from '@/hooks/use-store-settings';
import { useCartSync } from '@/hooks/use-cart-sync';

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, total, clearCart, syncWithProducts, isLoaded } = useCart();
  useCartSync(syncWithProducts, isLoaded);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { settings, error: settingsError } = useStoreSettings();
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
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCoupon(null);
        setCouponError(data.error || 'Invalid or expired coupon code.');
        return;
      }
      setCoupon(data);
      setCouponInput(data.code);
    } catch {
      setCouponError('Could not check the coupon. Please try again.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-16">
        <h2 className="text-4xl font-headline font-bold mb-12 text-center">Checkout</h2>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          <div className="space-y-10">
            <section className="space-y-6">
              <h3 className="text-xl font-headline font-bold border-b pb-2">Shipping Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-[10px] uppercase font-bold tracking-widest">Full Name</Label>
                  <Input id="name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="rounded-none h-12" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-[10px] uppercase font-bold tracking-widest">Phone Number</Label>
                  <Input id="phone" required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="rounded-none h-12" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="text-[10px] uppercase font-bold tracking-widest">Email Address</Label>
                <Input id="email" type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="rounded-none h-12" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address" className="text-[10px] uppercase font-bold tracking-widest">Full Address</Label>
                <Input id="address" required value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className="rounded-none h-12" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city" className="text-[10px] uppercase font-bold tracking-widest">City</Label>
                <Input id="city" required value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} className="rounded-none h-12" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-[10px] uppercase font-bold tracking-widest">Delivery Notes (Optional)</Label>
                <Textarea id="notes" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} className="rounded-none" />
              </div>
            </section>

            <section className="space-y-6 p-6 bg-secondary/20 border">
              <h3 className="text-xl font-headline font-bold">Personalization</h3>
              <div className="flex items-center space-x-2">
                <Checkbox id="giftWrap" checked={formData.giftWrap} onCheckedChange={(val: boolean) => setFormData({...formData, giftWrap: val})} />
                <Label htmlFor="giftWrap" className="text-sm font-medium">
                  Add Luxury Gift Wrapping{settings ? ` (+${formatPKR(settings.gift_wrap_fee)})` : ''}
                </Label>
              </div>
              {formData.giftWrap && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                  <Label htmlFor="giftMessage" className="text-[10px] uppercase font-bold tracking-widest">Gift Message</Label>
                  <Textarea id="giftMessage" placeholder="Type your personal message here..." value={formData.giftMessage} onChange={e => setFormData({...formData, giftMessage: e.target.value})} className="rounded-none" />
                </div>
              )}
            </section>
          </div>

          <div className="space-y-8">
            <Card className="rounded-none border-2 border-primary/20">
              <CardHeader>
                <CardTitle className="font-headline">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  {cart.map(item => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.name} x {item.quantity} ({item.size})</span>
                      <span className="font-bold">{formatPKR(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="coupon" className="text-[10px] uppercase font-bold tracking-widest">Coupon Code</Label>
                  <div className="flex gap-2">
                    <Input
                      id="coupon"
                      value={couponInput}
                      onChange={e => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (coupon) setCoupon(null);
                        setCouponError(null);
                      }}
                      className="rounded-none h-11 uppercase"
                      autoComplete="off"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={applyCoupon}
                      disabled={checkingCoupon || !couponInput.trim()}
                      className="rounded-none h-11 uppercase tracking-widest text-[10px] font-bold"
                    >
                      {checkingCoupon ? '…' : 'Apply'}
                    </Button>
                  </div>
                  {couponError && <p className="text-xs text-destructive">{couponError}</p>}
                  {coupon && (
                    <p className="text-xs text-green-500">
                      {coupon.code} applied: {coupon.discount_percentage}% off your items.
                    </p>
                  )}
                </div>

                <Separator />

                {settingsError && (
                  <p className="text-xs text-destructive">
                    Could not load delivery fees. Your total will be confirmed when we call you.
                  </p>
                )}
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatPKR(total)}</span>
                  </div>
                  {totals && totals.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount ({coupon?.code})</span>
                      <span>-{formatPKR(totals.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery</span>
                    <span>{totals ? (totals.delivery > 0 ? formatPKR(totals.delivery) : 'Free') : '…'}</span>
                  </div>
                  {formData.giftWrap && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Gift Wrapping</span>
                      <span>{totals ? formatPKR(totals.giftWrap) : '…'}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-bold pt-4 border-t">
                    <span>Total Amount</span>
                    <span className="text-primary">{totals ? formatPKR(totals.total) : '…'}</span>
                  </div>
                </div>

                <div className="pt-6 space-y-4">
                  <h4 className="text-sm font-bold uppercase tracking-widest">Payment Method</h4>
                  <div className="p-4 border border-primary/50 bg-primary/5 rounded-none flex items-center justify-between">
                    <span className="font-bold">Cash on Delivery</span>
                    <div className="w-4 h-4 rounded-full border-2 border-primary bg-primary" />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting || (!settings && !settingsError)}
                  className="w-full h-14 rounded-none text-lg font-bold uppercase tracking-widest"
                >
                  {isSubmitting ? 'Processing...' : 'Place Order'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </form>
      </div>

      {/* Order Success — tracking ID handoff */}
      <Dialog
        open={Boolean(placedOrderId)}
        // Force the user to dismiss intentionally — the tracking ID
        // matters and we don't want a stray click to lose it.
        onOpenChange={(open) => {
          if (!open && placedOrderId) {
            router.push(`/order-confirmation/${placedOrderId}`);
          }
        }}
      >
        <DialogContent
          className="max-w-md rounded-none border-2 border-primary/40 bg-card p-0"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          {placedOrderId && (
            <div className="p-8 space-y-6 text-center">
              <DialogHeader className="space-y-3">
                <div className="flex justify-center">
                  <CheckCircle2 className="w-14 h-14 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-headline font-bold text-center">
                  Order Placed
                </DialogTitle>
                <DialogDescription className="text-center text-muted-foreground text-sm">
                  Thank you. We will reach out by phone to confirm your order shortly.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <p className="text-[10px] uppercase tracking-[0.4em] font-bold text-muted-foreground">
                  Your Tracking ID
                </p>
                <div className="border border-primary/30 bg-primary/5 p-4 flex items-center justify-between gap-2">
                  <code className="font-mono text-lg md:text-xl tracking-wider text-primary truncate">
                    {placedOrderId}
                  </code>
                  <Button
                    type="button"
                    onClick={handleCopyTrackingId}
                    size="sm"
                    variant="ghost"
                    className="rounded-none h-9 px-3 border border-primary/30 text-primary hover:bg-primary/10"
                    aria-label="Copy tracking ID"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-1.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-1.5" /> Copy
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-yellow-500/5 border border-yellow-500/20 text-left">
                <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Save this tracking ID. You will need it to check the status of
                  your order from the{' '}
                  <Link
                    href="/track-order"
                    className="text-primary underline-offset-2 hover:underline"
                  >
                    Track Order
                  </Link>{' '}
                  page.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                <Link
                  href="/track-order"
                  className="w-full"
                >
                  <Button
                    variant="outline"
                    className="w-full rounded-none uppercase tracking-widest font-bold text-[10px] h-11 border-primary/30"
                  >
                    Track Later
                  </Button>
                </Link>
                <Link
                  href={`/order-confirmation/${placedOrderId}`}
                  className="w-full"
                >
                  <Button
                    className="w-full rounded-none uppercase tracking-widest font-bold text-[10px] h-11"
                  >
                    View Order Details
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
