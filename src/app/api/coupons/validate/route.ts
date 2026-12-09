import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateCoupon } from '@/lib/supabase/queries/settings';

/** Public: check a coupon code at checkout. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (!code || code.length > 50) {
      return NextResponse.json({ error: 'Invalid or expired coupon code.' }, { status: 404 });
    }
    const supabase = await createClient();
    const coupon = await validateCoupon(supabase, code);
    if (!coupon) {
      return NextResponse.json({ error: 'Invalid or expired coupon code.' }, { status: 404 });
    }
    return NextResponse.json(coupon);
  } catch (error) {
    console.error('Coupon check error:', error);
    return NextResponse.json({ error: 'Could not check the coupon. Please try again.' }, { status: 500 });
  }
}
