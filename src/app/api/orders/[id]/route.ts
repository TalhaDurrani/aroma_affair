import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getOrderById, getOrderTracking, updateOrderStatus } from '@/lib/supabase/queries/orders';
import { OrderStatus } from '@/lib/types';
import { requireAdmin } from '@/lib/supabase/auth';

const ALLOWED_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed_via_call',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
];

/**
 * Public — used by the order confirmation page and the /track-order
 * flow. Lookup requires the full random tracking code, so it cannot be
 * enumerated.
 *
 * Row-level security decides what comes back: the customer who owns the
 * order and admins can read the full record; anyone else gets the
 * tracking view from `get_order_tracking`, which leaves out address,
 * email, phone and notes.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const fullOrder = await getOrderById(supabase, id);
    if (fullOrder) {
      return NextResponse.json(fullOrder, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const tracking = await getOrderTracking(supabase, id);
    if (!tracking) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json(tracking, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error: any) {
    console.error('Order lookup error:', error);
    return NextResponse.json({ error: 'Could not load the order' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { supabase } = guard;

  try {
    const { id } = await params;
    const body = await request.json();
    const status = body.status;

    if (!status || !(ALLOWED_STATUSES as string[]).includes(status)) {
      return NextResponse.json(
        { error: 'Valid status is required' },
        { status: 400 }
      );
    }

    await updateOrderStatus(supabase, id, status as OrderStatus);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
