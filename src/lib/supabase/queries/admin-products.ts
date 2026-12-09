import type { SupabaseClient } from '@supabase/supabase-js';
import { ALLOWED_IMAGE_HOSTS, isAllowedImageUrl } from '@/lib/image-hosts';

const CATEGORIES = ['Men', 'Women', 'Unisex'];
const CONCENTRATIONS = ['EDP', 'EDT', 'Parfum'];

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : [];

/**
 * Check and normalise the product fields an admin sends. Variant prices
 * and stock are checked again inside admin_save_variants.
 */
export function parseProductInput(body: any):
  | { value: Record<string, unknown>; variants: unknown[] }
  | { error: string } {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) return { error: 'Name is required.' };
  if (!CATEGORIES.includes(body?.category)) return { error: 'Choose a category.' };
  if (body?.concentration && !CONCENTRATIONS.includes(body.concentration)) {
    return { error: 'Choose a valid concentration.' };
  }
  const images = strings(body?.images);
  if (images.some((u) => !isAllowedImageUrl(u))) {
    return {
      error: `Image links must be https:// links on one of: ${ALLOWED_IMAGE_HOSTS.join(', ')}. Upload images to Supabase Storage and paste their public link.`,
    };
  }
  if (!Array.isArray(body?.variants) || body.variants.length === 0) {
    return { error: 'Add at least one size.' };
  }
  return {
    value: {
      name,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      category: body.category,
      concentration: body.concentration || null,
      images,
      topNotes: strings(body.topNotes),
      middleNotes: strings(body.middleNotes),
      baseNotes: strings(body.baseNotes),
    },
    variants: body.variants,
  };
}

/** Save all sizes of a product in one transaction (never deletes a size). */
export async function saveVariants(
  supabase: SupabaseClient,
  productId: string,
  variants: unknown[]
): Promise<void> {
  const { error } = await supabase.rpc('admin_save_variants', {
    p_product_id: productId,
    p_variants: variants,
  });
  if (error) throw error;
}
