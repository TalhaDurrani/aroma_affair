"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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

  const field = (key: keyof SettingsForm, label: string, hint: string) => (
    <div className="space-y-2">
      <Label htmlFor={key} className="text-[10px] uppercase font-bold tracking-widest">{label}</Label>
      <Input
        id={key}
        type="number"
        min={0}
        step={1}
        value={form?.[key] ?? ''}
        onChange={(e) => form && setForm({ ...form, [key]: e.target.value })}
        className="rounded-none h-11"
      />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="h-20 border-b flex items-center px-8 bg-card gap-4">
        <Link href="/admin">
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground" aria-label="Back to dashboard">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <h1 className="text-2xl font-headline font-bold">Store Settings</h1>
      </header>

      <main className="p-8 container mx-auto max-w-3xl space-y-8">
        <Card className="rounded-none">
          <CardHeader className="border-b">
            <CardTitle className="font-headline">Fees and limits</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {!form ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : (
              <form onSubmit={saveSettings} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {field('delivery_fee', 'Delivery fee (PKR)', 'Charged on every order.')}
                  {field(
                    'free_delivery_threshold',
                    'Free delivery from (PKR)',
                    'Orders with a subtotal at or above this get free delivery. Leave empty to turn off.'
                  )}
                  {field('gift_wrap_fee', 'Gift wrapping (PKR)', 'Charged when the customer adds gift wrapping.')}
                  {field(
                    'max_orders_per_phone_per_day',
                    'Orders per phone per day',
                    'Stops one phone number from placing more orders than this in 24 hours.'
                  )}
                </div>
                <Button type="submit" disabled={savingSettings} className="rounded-none uppercase tracking-widest font-bold text-xs h-11">
                  {savingSettings && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Save settings
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-none">
          <CardHeader className="border-b">
            <CardTitle className="font-headline">Coupons</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <form onSubmit={addCoupon} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="space-y-2">
                <Label htmlFor="coupon-code" className="text-[10px] uppercase font-bold tracking-widest">Code</Label>
                <Input
                  id="coupon-code"
                  required
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                  placeholder="EID20"
                  className="rounded-none h-11 uppercase"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="coupon-pct" className="text-[10px] uppercase font-bold tracking-widest">Discount %</Label>
                <Input
                  id="coupon-pct"
                  required
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={newCoupon.discount_percentage}
                  onChange={(e) => setNewCoupon({ ...newCoupon, discount_percentage: e.target.value })}
                  className="rounded-none h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="coupon-expiry" className="text-[10px] uppercase font-bold tracking-widest">Expires (optional)</Label>
                <Input
                  id="coupon-expiry"
                  type="date"
                  value={newCoupon.expires_at}
                  onChange={(e) => setNewCoupon({ ...newCoupon, expires_at: e.target.value })}
                  className="rounded-none h-11"
                />
              </div>
              <Button type="submit" disabled={savingCoupon} className="rounded-none uppercase tracking-widest font-bold text-xs h-11">
                {savingCoupon ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                Add coupon
              </Button>
            </form>

            {coupons.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No coupons yet.</p>
            ) : (
              <div className="divide-y border">
                {coupons.map((c) => {
                  const expired = c.expires_at ? new Date(c.expires_at) <= new Date() : false;
                  return (
                    <div key={c.id} className="flex items-center justify-between p-4 gap-4">
                      <div>
                        <p className="font-mono font-bold">{c.code}</p>
                        <p className="text-xs text-muted-foreground">
                          {c.discount_percentage}% off
                          {c.expires_at && ` · expires ${new Date(c.expires_at).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {expired ? 'Expired' : c.is_active ? 'Active' : 'Off'}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => toggleCoupon(c)} className="rounded-none text-[10px] uppercase tracking-widest h-8">
                          {c.is_active ? 'Turn off' : 'Turn on'}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => removeCoupon(c)} className="text-destructive h-8" aria-label={`Delete coupon ${c.code}`}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              The discount is taken off the items&apos; subtotal. Delivery and gift wrapping are charged in full.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
