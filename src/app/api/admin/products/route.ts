import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/auth';
import { getAllProductsAdmin } from '@/lib/supabase/queries/products';

/** Admin: every product, including deactivated ones, with all sizes. */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    return NextResponse.json(await getAllProductsAdmin(guard.supabase));
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
