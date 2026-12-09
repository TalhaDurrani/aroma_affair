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
  if (images.length > 10) return { error: 'A product can have up to 10 photos.' };
  if (images.some((u) => !isAllowedImageUrl(u))) {
    return {
      error: `One photo link is from a site the shop can't load images from. Upload the photo with "Add photos" instead, or use a link from: ${ALLOWED_IMAGE_HOSTS.join(', ')}.`,
    };
  }
  if (!Array.isArray(body?.variants) || body.variants.length === 0) {
    return { error: 'Add at least one size.' };
  }
  const variantImages = body.variants
    .map((v: any) => (typeof v?.image_url === 'string' ? v.image_url.trim() : ''))
    .filter(Boolean);
  if (variantImages.some((u: string) => !isAllowedImageUrl(u))) {
    return { error: 'One size has a photo from a site the shop cannot load. Upload it instead.' };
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
      sold_out: Boolean(body.sold_out),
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
