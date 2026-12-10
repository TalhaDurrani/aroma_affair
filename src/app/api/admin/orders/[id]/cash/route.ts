import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/auth';

type Context = { params: Promise<{ id: string }> };
const privateHeaders = { 'Cache-Control': 'private, no-store' };

export async function GET(_request: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const { data, error } = await guard.supabase
    .from('order_cod_payments')
    .select('amount, collected_at')
    .eq('order_id', id)
    .maybeSingle();

  if (error) {
    console.error('Cash record lookup failed:', error);
    return NextResponse.json({ error: 'Could not load the cash record.' }, { status: 500 });
  }
  return NextResponse.json({ payment: data }, { headers: privateHeaders });
}

export async function PUT(request: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const timestamp = body?.collectedAt;
  if (typeof body?.collected !== 'boolean' || (!body.collected && (
    typeof timestamp !== 'string' || !Number.isFinite(Date.parse(timestamp))
  ))) {
    return NextResponse.json({ error: 'A valid cash action is required.' }, { status: 400 });
  }

  const { data, error } = await guard.supabase.rpc('admin_set_cod_payment', {
    p_order_id: id,
    p_collected: body.collected,
    p_expected_collected_at: body.collected ? null : timestamp,
  });
  if (error) {
    if (error.code === '42501' || error.code === 'P0002') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (error.code === 'P0001') {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Cash record update failed:', error);
    return NextResponse.json({ error: 'Could not update the cash record.' }, { status: 500 });
  }
  return NextResponse.json({ payment: data }, { headers: privateHeaders });
}
