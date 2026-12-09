import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/auth';
import { createCoupon, listCoupons } from '@/lib/supabase/queries/settings';
import { parseCouponInput } from './parse';

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    return NextResponse.json(await listCoupons(guard.supabase));
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const parsed = parseCouponInput(await request.json());
    if ('error' in parsed) return NextResponse.json(parsed, { status: 400 });
    const coupon = await createCoupon(guard.supabase, parsed.value);
    return NextResponse.json(coupon, { status: 201 });
  } catch (error: any) {
    const message = error?.code === '23505' ? 'A coupon with this code already exists.' : error.message;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
