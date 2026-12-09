import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/auth';
import { deleteCoupon, updateCoupon } from '@/lib/supabase/queries/settings';
import { parseCouponInput } from '../parse';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const { id } = await params;
    const parsed = parseCouponInput(await request.json());
    if ('error' in parsed) return NextResponse.json(parsed, { status: 400 });
    await updateCoupon(guard.supabase, id, parsed.value);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    const message = error?.code === '23505' ? 'A coupon with this code already exists.' : error.message;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const { id } = await params;
    await deleteCoupon(guard.supabase, id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
