import { requireAdmin } from '@/lib/supabase/auth';
import { getOrderById } from '@/lib/supabase/queries/orders';
import { isOrderEmailConfigured, sendOrderReceipt } from '@/lib/order-receipt';
import { rateLimit } from '@/lib/rate-limit';
import { TRACKING_ID_RE } from '@/lib/validation';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!TRACKING_ID_RE.test(id)) return Response.json({ error: 'Order not found.' }, { status: 404 });
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return Response.json({ error: 'Expected JSON.' }, { status: 415 });
  }
  if (!isOrderEmailConfigured()) {
    return Response.json({ error: 'Set up order emails before sending a receipt.' }, { status: 503 });
  }
  if (!rateLimit(`receipt:${id}`, 3, 60_000)) {
    return Response.json({ error: 'Please wait a minute before retrying.' }, { status: 429 });
  }

  try {
    const order = await getOrderById(guard.supabase, id);
    if (!order?.email) return Response.json({ error: 'No email address is available for this order.' }, { status: 404 });

    const result = await sendOrderReceipt(order, order.email);
    if (result.status !== 'accepted') {
      if (result.status === 'failed') console.error('Admin receipt send failed:', result.providerStatus ?? 'network');
      return Response.json({ error: 'The email service could not accept this receipt. Try again shortly.' }, { status: 502 });
    }
    return Response.json({ success: true });
  } catch {
    return Response.json({ error: 'Could not load the receipt. Try again shortly.' }, { status: 500 });
  }
}
