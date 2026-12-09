"use client";

import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, Truck, Gift, ShieldCheck, Tag, Ticket } from 'lucide-react';
import { AdminHeader } from '@/components/admin/AdminShell';
import { formatPKR, cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import type { Coupon, StoreSettings } from '@/lib/types';

type SettingsForm = {
  delivery_fee: string;
  free_delivery_threshold: string;
  gift_wrap_fee: string;
  max_orders_per_phone_per_day: string;
};

const emptyCoupon = { code: '', discount_percentage: '', expires_at: '' };

async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return data.error || fallback;
}

export default function AdminSettingsPage() {
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [newCoupon, setNewCoupon] = useState(emptyCoupon);
  const [savingCoupon, setSavingCoupon] = useState(false);

  const loadCoupons = () =>
    fetch('/api/admin/coupons')
      .then((res) => res.json())
      .then((data) => Array.isArray(data) && setCoupons(data))
      .catch(() => toast({ variant: 'destructive', title: 'Error', description: 'Could not load coupons.' }));

  useEffect(() => {
    fetch('/api/settings')
      .then((res) => res.json())
      .then((s: StoreSettings) =>
        setForm({
          delivery_fee: String(s.delivery_fee),
          free_delivery_threshold: s.free_delivery_threshold === null ? '' : String(s.free_delivery_threshold),
          gift_wrap_fee: String(s.gift_wrap_fee),
          max_orders_per_phone_per_day: String(s.max_orders_per_phone_per_day),
        })
      )
      .catch(() => toast({ variant: 'destructive', title: 'Error', description: 'Could not load settings.' }));
    loadCoupons();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await readError(res, 'Could not save settings.'));
      toast({ title: 'Saved', description: 'Store fees updated. New orders use them right away.' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setSavingSettings(false);
    }
  };

  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCoupon(true);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newCoupon.code,
          discount_percentage: Number(newCoupon.discount_percentage),
          expires_at: newCoupon.expires_at || null,
          is_active: true,
        }),
      });
      if (!res.ok) throw new Error(await readError(res, 'Could not add coupon.'));
      setNewCoupon(emptyCoupon);
      toast({ title: 'Coupon added' });
      loadCoupons();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setSavingCoupon(false);
    }
  };

  const toggleCoupon = async (coupon: Coupon) => {
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...coupon, is_active: !coupon.is_active }),
    });
    if (!res.ok) {
      toast({ variant: 'destructive', title: 'Error', description: await readError(res, 'Could not update coupon.') });
      return;
    }
    loadCoupons();
  };

  const removeCoupon = async (coupon: Coupon) => {
    if (!confirm(`Delete coupon ${coupon.code}? Past orders keep the code they used.`)) return;
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast({ variant: 'destructive', title: 'Error', description: await readError(res, 'Could not delete coupon.') });
      return;
    }
    loadCoupons();
  };

  const num = (v: string | undefined) => (v && v.trim() !== '' ? Number(v) : null);
  // A worked example so the numbers are easy to sanity-check.
  const sample = 5000;
  const fee = num(form?.delivery_fee) ?? 0;
  const freeFrom = num(form?.free_delivery_threshold);
  const sampleDelivery = freeFrom !== null && sample >= freeFrom ? 0 : fee;

  const field = (key: keyof SettingsForm, label: string, hint: string, icon: typeof Truck, unit = 'PKR') => {
    const Icon = icon;
    return (
      <div className="rounded-[22px] bg-sand/60 p-4">
        <label htmlFor={key} className="flex items-center gap-2.5 font-medium">
          <span className="w-8 h-8 rounded-full bg-white text-velvet flex items-center justify-center"><Icon className="w-4 h-4" /></span>
          {label}
        </label>
        <div className="relative mt-3">
          <input
            id={key}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={form?.[key] ?? ''}
            onChange={(e) => form && setForm({ ...form, [key]: e.target.value })}
            className={cn('input-soft', unit === 'PKR' && 'pl-14')}
          />
          {unit === 'PKR' ? (
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-ink-soft">PKR</span>
          ) : (
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-soft">{unit}</span>
          )}
        </div>
        <p className="mt-2 text-xs text-ink-soft leading-relaxed">{hint}</p>
      </div>
    );
  };

  return (
    <>
      <AdminHeader
        eyebrow="Settings"
        title={<>Fees <span className="t-script text-velvet text-[1.1em]">&amp;</span> coupons</>}
        description="Changes apply to new orders straight away. Past orders keep what they were charged."
      />

      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-4 md:gap-6 items-start">
        <section data-reveal className="card-soft p-5 md:p-7">
          <h2 className="t-h2">Delivery and extras</h2>
          {!form ? (
            <div className="flex justify-center py-14"><Loader2 className="w-6 h-6 animate-spin text-ink-soft" /></div>
          ) : (
            <form onSubmit={saveSettings} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {field('delivery_fee', 'Delivery fee', 'Added to every order.', Truck)}
                {field('free_delivery_threshold', 'Free delivery from', 'Orders at or above this subtotal ship free. Leave empty to turn off.', Gift)}
                {field('gift_wrap_fee', 'Gift wrapping', 'Charged when the customer ticks gift wrapping.', Gift)}
                {field('max_orders_per_phone_per_day', 'Orders per phone, per day', 'Stops one number from placing more than this in 24 hours.', ShieldCheck, 'orders')}
              </div>

              <div className="rounded-[22px] border border-velvet/20 bg-blush/50 px-5 py-4 text-sm">
                <p className="font-medium text-velvet">Example</p>
                <p className="mt-1 text-ink-soft">
                  A {formatPKR(sample)} order pays{' '}
                  <strong className="text-ink">{sampleDelivery === 0 ? 'no delivery' : `${formatPKR(sampleDelivery)} delivery`}</strong>
                  {' '}and totals <strong className="text-ink">{formatPKR(sample + sampleDelivery)}</strong> before any gift wrap or coupon.
                </p>
              </div>

              <button type="submit" disabled={savingSettings} className="btn-dark btn-sm h-12 w-full sm:w-auto">
                {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                Save changes
              </button>
            </form>
          )}
        </section>

        <section data-reveal className="card-soft p-5 md:p-7">
          <h2 className="t-h2">Coupons</h2>
          <p className="text-sm text-ink-soft mt-1">Taken off the items&apos; subtotal. Delivery and gift wrapping are charged in full.</p>

          <form onSubmit={addCoupon} className="mt-6 rounded-[22px] bg-sand/60 p-4 space-y-3">
            <div className="grid grid-cols-[1.4fr_1fr] gap-3">
              <div>
                <label htmlFor="coupon-code" className="input-label">Code</label>
                <input
                  id="coupon-code"
                  required
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                  placeholder="EID20"
                  className="input-soft h-12 uppercase font-mono tracking-wider"
                />
              </div>
              <div>
                <label htmlFor="coupon-pct" className="input-label">Discount</label>
                <div className="relative">
                  <input
                    id="coupon-pct"
                    required
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={100}
                    step={1}
                    value={newCoupon.discount_percentage}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discount_percentage: e.target.value })}
                    className="input-soft h-12 pr-10"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft">%</span>
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="coupon-expiry" className="input-label">Ends on <span className="font-normal text-ink-soft">(optional)</span></label>
              <input
                id="coupon-expiry"
                type="date"
                value={newCoupon.expires_at}
                onChange={(e) => setNewCoupon({ ...newCoupon, expires_at: e.target.value })}
                className="input-soft h-12"
              />
            </div>
            <button type="submit" disabled={savingCoupon} className="btn-dark btn-sm h-11 w-full">
              {savingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create coupon
            </button>
          </form>

          {coupons.length === 0 ? (
            <div className="text-center py-10">
              <span className="mx-auto w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center"><Ticket className="w-5 h-5" /></span>
              <p className="text-sm text-ink-soft mt-3">No coupons yet.</p>
            </div>
          ) : (
            <ul className="mt-5 space-y-2">
              {coupons.map((c) => {
                const expired = c.expires_at ? new Date(c.expires_at) <= new Date() : false;
                const on = c.is_active && !expired;
                return (
                  <li key={c.id} className={cn('rounded-[20px] border border-ink/[0.07] bg-white p-3 pl-4 flex items-center gap-3', !on && 'opacity-70')}>
                    <span className={cn('w-10 h-10 rounded-full flex items-center justify-center shrink-0', on ? 'bg-velvet text-white' : 'bg-sand text-ink-soft')}>
                      <Tag className="w-4 h-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-mono font-semibold tracking-wider">{c.code}</span>
                      <span className="block text-xs text-ink-soft">
                        {c.discount_percentage}% off
                        {c.expires_at && (expired ? ' · ended ' : ' · ends ') + new Date(c.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                    </span>
                    {!expired && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.is_active}
                        aria-label={`${c.code} ${c.is_active ? 'on' : 'off'}`}
                        onClick={() => toggleCoupon(c)}
                        className={cn('relative w-12 h-7 rounded-full transition-colors shrink-0', c.is_active ? 'bg-velvet' : 'bg-ink/20')}
                      >
                        <span className={cn('absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform', c.is_active && 'translate-x-5')} />
                      </button>
                    )}
                    <button type="button" onClick={() => removeCoupon(c)} className="icon-btn w-10 h-10 text-ink-soft hover:text-velvet hover:bg-blush" aria-label={`Delete coupon ${c.code}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
