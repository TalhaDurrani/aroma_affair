import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getActiveProducts } from '@/lib/supabase/queries/products';
import { requireAdmin } from '@/lib/supabase/auth';
import { parseProductInput, saveVariants } from '@/lib/supabase/queries/admin-products';
import { isUuid } from '@/lib/validation';
import { MAX_ORDER_LINES } from '@/lib/pricing';

/** Public: active products for the storefront. Admins use /api/admin/products. */
export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get('ids')?.split(',');
  if (ids && (ids.length > MAX_ORDER_LINES || ids.some((id) => !isUuid(id)))) {
    return NextResponse.json({ error: 'Invalid product IDs' }, { status: 400 });
  }
  try {
    const supabase = await createClient();
    const products = await getActiveProducts(supabase, { ids });
    return NextResponse.json(products, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Products load error:', error);
    return NextResponse.json({ error: 'Could not load products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { supabase } = guard;

  try {
    const parsed = parseProductInput(await request.json());
    if ('error' in parsed) return NextResponse.json(parsed, { status: 400 });

    const { data: product, error: productError } = await supabase
      .from('products')
      .insert({ ...parsed.value, is_active: true })
      .select('id')
      .single();
    if (productError) throw productError;

    try {
      await saveVariants(supabase, product.id, parsed.variants);
    } catch (variantError) {
      // Don't leave a product with no sizes behind.
      await supabase.from('products').delete().eq('id', product.id);
      throw variantError;
    }

    return NextResponse.json({ success: true, productId: product.id }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Could not save product' }, { status: 400 });
  }
}
