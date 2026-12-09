import type { Product, ProductVariant } from '@/lib/types';

/** "50" → "50 ml", "50ml" → "50 ml"; anything else (e.g. "Travel set") as typed. */
export function formatSize(size: string): string {
  const s = size.trim();
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(ml)?$/i);
  return m ? `${m[1]} ml` : s;
}

/** Plain-language names for each concentration, for shoppers and the admin. */
export const CONCENTRATION_INFO: Record<string, { short: string; name: string; easy: string }> = {
  Parfum: { short: 'Parfum', name: 'Extrait de Parfum', easy: 'Strongest · lasts 8–12 hours' },
  EDP: { short: 'EDP', name: 'Eau de Parfum', easy: 'Strong · lasts 6–8 hours' },
  EDT: { short: 'EDT', name: 'Eau de Toilette', easy: 'Light & fresh · lasts 3–5 hours' },
};

export function concentrationName(c?: string | null): string | null {
  return c ? CONCENTRATION_INFO[c]?.name ?? c : null;
}

/** The size's own photo, else the product's main photo. */
export function variantImage(product: Pick<Product, 'images'>, variant?: Pick<ProductVariant, 'image_url'> | null): string | undefined {
  return variant?.image_url || product.images[0] || undefined;
}
