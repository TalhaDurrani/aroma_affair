import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/supabase/auth';
import { getStoreSettings, updateStoreSettings } from '@/lib/supabase/queries/settings';
import { toNonNegativeInt } from '@/lib/validation';

/** Public: the fees the storefront shows (delivery, gift wrap, ...). */
export async function GET() {
  try {
    const supabase = await createClient();
    const settings = await getStoreSettings(supabase);
    return NextResponse.json(settings);
  } catch (error) {
    console.error('Settings load error:', error);
    return NextResponse.json({ error: 'Could not load store settings' }, { status: 500 });
  }
}

/** Admin: change fees and limits. */
export async function PUT(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const delivery_fee = toNonNegativeInt(body.delivery_fee);
    const gift_wrap_fee = toNonNegativeInt(body.gift_wrap_fee);
    const max_orders = toNonNegativeInt(body.max_orders_per_phone_per_day);
    const threshold =
      body.free_delivery_threshold === null || body.free_delivery_threshold === ''
        ? null
        : toNonNegativeInt(body.free_delivery_threshold);

    if (delivery_fee === null || gift_wrap_fee === null) {
      return NextResponse.json(
        { error: 'Fees must be whole PKR amounts of 0 or more.' },
        { status: 400 }
      );
    }
    if (body.free_delivery_threshold !== null && body.free_delivery_threshold !== '' && threshold === null) {
      return NextResponse.json(
        { error: 'Free delivery threshold must be a whole PKR amount, or empty to turn it off.' },
        { status: 400 }
      );
    }
    if (max_orders === null || max_orders < 1) {
      return NextResponse.json(
        { error: 'Daily order limit per phone must be 1 or more.' },
        { status: 400 }
      );
    }

    const settings = await updateStoreSettings(guard.supabase, {
      delivery_fee,
      gift_wrap_fee,
      free_delivery_threshold: threshold,
      max_orders_per_phone_per_day: max_orders,
    });
    return NextResponse.json(settings);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Could not save settings' }, { status: 500 });
  }
}
