import type { Coupon } from '@/lib/types';

type CouponInput = Pick<Coupon, 'code' | 'discount_percentage' | 'is_active' | 'expires_at'>;

export function parseCouponInput(body: any): { value: CouponInput } | { error: string } {
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9_-]{3,50}$/.test(code)) {
    return { error: 'Code must be 3-50 letters, numbers, - or _.' };
  }
  const pct = Number(body?.discount_percentage);
  if (!Number.isInteger(pct) || pct < 1 || pct > 100) {
    return { error: 'Discount must be a whole percentage from 1 to 100.' };
  }
  let expires_at: string | null = null;
  if (body?.expires_at) {
    const d = new Date(body.expires_at);
    if (Number.isNaN(d.getTime())) return { error: 'Expiry date is not valid.' };
    expires_at = d.toISOString();
  }
  return {
    value: { code, discount_percentage: pct, is_active: body?.is_active !== false, expires_at },
  };
}
