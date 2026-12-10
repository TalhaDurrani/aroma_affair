import { after, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createOrderSafely, getOrdersAdmin, getOrderTracking } from '@/lib/supabase/queries/orders';
import { OrderStatus } from '@/lib/types';
import { requireAdmin } from '@/lib/supabase/auth';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { isOrderEmailConfigured, sendOrderReceipt } from '@/lib/order-receipt';

// Order attempts per IP per 10 minutes.
const ORDER_ATTEMPTS_PER_WINDOW = 10;
const ORDER_WINDOW_MS = 10 * 60 * 1000;

const ALLOWED_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed_via_call',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
];

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { supabase } = guard;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const status =
      statusParam && (ALLOWED_STATUSES as string[]).includes(statusParam)
        ? (statusParam as OrderStatus)
        : undefined;

    const page = Number(searchParams.get('page') ?? 1);
    const requestedSize = Number(searchParams.get('pageSize') ?? 25);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(requestedSize) || requestedSize < 1) {
      return NextResponse.json({ error: 'Invalid pagination' }, { status: 400 });
    }
    const pageSize = Math.min(100, requestedSize);

    const result = await getOrdersAdmin(supabase, { status, page, pageSize });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const body = await request.json();

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: 'Cart is empty' },
        { status: 400 }
      );
    }

    if (
      typeof body.customerName !== 'string' || !body.customerName.trim() ||
      typeof body.email !== 'string' || !body.email.trim() ||
      typeof body.phone !== 'string' || !body.phone.trim() ||
      typeof body.address !== 'string' || !body.address.trim() ||
      typeof body.city !== 'string' || !body.city.trim()
    ) {
      return NextResponse.json(
        { error: 'Missing required shipping fields' },
        { status: 400 }
      );
    }

    // Only attempts that reach the database count towards the limit, so a
    // shopper fixing a typo in the form is never locked out.
    if (!rateLimit(`order:${clientIp(request)}`, ORDER_ATTEMPTS_PER_WINDOW, ORDER_WINDOW_MS)) {
      return NextResponse.json(
        { error: 'Too many order attempts from this connection. Please wait 10 minutes and try again.' },
        { status: 429 }
      );
    }

    // The order's owner is taken from the session inside the database
    // function (auth.uid()); nothing in the request body can set it.
    const email = body.email.trim();
    const orderId = await createOrderSafely(supabase, {
      customerName: body.customerName.trim(),
      email,
      phone: body.phone.trim(),
      address: body.address.trim(),
      city: body.city.trim(),
      postal_code: body.postal_code || undefined,
      notes: body.notes || undefined,
      giftWrap: Boolean(body.giftWrap),
      giftMessage: body.giftMessage || undefined,
      coupon_code: body.coupon_code || undefined,
      items: body.items.map((i: any) => ({
        variantId: String(i.variantId),
        quantity: Number(i.quantity),
      })),
    });

    let receiptScheduled = false;
    if (isOrderEmailConfigured()) {
      // An email issue cannot undo an accepted order or make checkout retry it.
      try {
        after(async () => {
          try {
            const order = await getOrderTracking(supabase, orderId);
            if (!order) {
              console.error('Could not load the saved receipt for an accepted order.');
              return;
            }
            const result = await sendOrderReceipt(order, email);
            if (result.status === 'failed') console.error('Order receipt send failed:', result.providerStatus ?? 'network');
          } catch {
            console.error('Could not prepare an order receipt.');
          }
        });
        receiptScheduled = true;
      } catch {
        console.error('Could not schedule the order receipt.');
      }
    }
    return NextResponse.json({ success: true, orderId, receiptScheduled }, { status: 201 });
  } catch (error: any) {
    console.error('Order creation error:', error);
    // P0001 = a `raise exception` from create_order_with_stock: a
    // customer-facing message. Anything else stays in the server log.
    const message =
      error?.code === 'P0001' && error.message
        ? error.message
        : 'Failed to place order. Please try again.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
