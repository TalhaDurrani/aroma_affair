import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getProductWithVariants, updateProductFlags, setProductActive } from '@/lib/supabase/queries/products';
import { requireAdmin } from '@/lib/supabase/auth';
import { parseProductInput, saveVariants } from '@/lib/supabase/queries/admin-products';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const product = await getProductWithVariants(supabase, id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json(product);
  } catch (error) {
    console.error('Product load error:', error);
    return NextResponse.json({ error: 'Could not load product' }, { status: 500 });
  }
}

/** Admin: update details and sizes. Sizes left out are deactivated, never deleted. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { supabase } = guard;

  try {
    const { id } = await params;
    const parsed = parseProductInput(await request.json());
    if ('error' in parsed) return NextResponse.json(parsed, { status: 400 });

    // Sizes first: if they are invalid, nothing is changed.
    await saveVariants(supabase, id, parsed.variants);

    const { error: productError } = await supabase
      .from('products')
      .update(parsed.value)
      .eq('id', id);
    if (productError) throw productError;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Could not save product' }, { status: 400 });
  }
}

/**
 * Admin: show or hide a product, or mark it sold out.
 * Body: { is_active?: boolean, sold_out?: boolean } (at least one).
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    const body = await request.json();
    const patch: { is_active?: boolean; sold_out?: boolean } = {};
    if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
    if (typeof body.sold_out === 'boolean') patch.sold_out = body.sold_out;
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Send is_active or sold_out as true or false' }, { status: 400 });
    }
    await updateProductFlags(guard.supabase, id, patch);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/** Admin: hide a product (soft delete). Restore it with PATCH. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    await setProductActive(guard.supabase, id, false);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
