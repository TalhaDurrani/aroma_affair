import type { SupabaseClient } from '@supabase/supabase-js';
import type { Product, ProductVariant } from '@/lib/types';
import { isUuid } from '@/lib/validation';

// ─── DB row shapes ────────────────────────────────────────────────────────────

interface ProductRow {
  id: string;
  name: string;
  description: string;
  category: string;
  concentration: string | null;
  images: string[];
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  is_active: boolean;
  sold_out: boolean | null;
  created_at: string;
}

interface VariantRow {
  id: string;
  productId: string;
  size: string;
  price: number;
  stock: number;
  sku: string | null;
  is_active: boolean;
  image_url: string | null;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapVariant(row: VariantRow): ProductVariant {
  return {
    id: row.id,
    productId: row.productId,
    size: row.size,
    price: row.price,
    stock: row.stock,
    sku: row.sku ?? undefined,
    is_active: row.is_active,
    image_url: row.image_url ?? undefined,
  };
}

function mapProduct(row: ProductRow, variants: VariantRow[]): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category as Product['category'],
    concentration: (row.concentration as Product['concentration']) ?? undefined,
    images: row.images ?? [],
    topNotes: row.topNotes ?? [],
    middleNotes: row.middleNotes ?? [],
    baseNotes: row.baseNotes ?? [],
    is_active: row.is_active,
    sold_out: row.sold_out ?? false,
    createdAt: row.created_at,
    variants: variants.map(mapVariant),
  };
}

// ─── Query functions ──────────────────────────────────────────────────────────

/**
 * Fetch all active products sorted by `created_at DESC`, each with their
 * variants (all variant activity states included so UI can filter).
 */
export async function getActiveProducts(supabase: SupabaseClient, options: { limit?: number; ids?: string[] } = {}): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select(
      `id, name, description, category, concentration, images,
       "topNotes", "middleNotes", "baseNotes", is_active, sold_out, created_at,
       product_variants (id, "productId", size, price, stock, sku, is_active, image_url)`
    )
    .eq('is_active', true)
    .eq('product_variants.is_active', true)
    .order('created_at', { ascending: false });

  if (options.limit !== undefined) query = query.limit(options.limit);
  if (options.ids) query = query.in('id', options.ids);
  const { data, error } = await query;
  if (error) throw error;
  if (!data) return [];

  return (data as Array<ProductRow & { product_variants: VariantRow[] }>).map((row) =>
    mapProduct(row, row.product_variants ?? [])
  );
}

/**
 * Fetch a published product with its active variants.
 * Returns `null` when no product matches the given `id`.
 */
export async function getPublicProduct(
  supabase: SupabaseClient,
  id: string
): Promise<Product | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from('products')
    .select(
      `id, name, description, category, concentration, images,
       "topNotes", "middleNotes", "baseNotes", is_active, sold_out, created_at,
       product_variants (id, "productId", size, price, stock, sku, is_active, image_url)`
    )
    .eq('id', id)
    .eq('is_active', true)
    .eq('product_variants.is_active', true)
    .single();

  if (error) {
    // PostgREST returns PGRST116 when no row matches — treat as null
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  if (!data) return null;

  const row = data as ProductRow & { product_variants: VariantRow[] };
  return mapProduct(row, row.product_variants ?? []);
}

/**
 * Admin view: all products (active and inactive) with their variants.
 * The UI can derive variant count and total stock from the `variants` array.
 */
export async function getAllProductsAdmin(supabase: SupabaseClient): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(
      `id, name, description, category, concentration, images,
       "topNotes", "middleNotes", "baseNotes", is_active, sold_out, created_at,
       product_variants (id, "productId", size, price, stock, sku, is_active, image_url)`
    )
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (!data) return [];

  return (data as Array<ProductRow & { product_variants: VariantRow[] }>).map((row) =>
    mapProduct(row, row.product_variants ?? [])
  );
}

/**
 * Soft-delete a product by setting `is_active = false`.
 * Preserves referential integrity in `order_items`.
 */
export async function softDeleteProduct(
  supabase: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ is_active: false })
    .eq('id', id);

  if (error) throw error;
}

/**
 * Set the `is_active` flag on a product to an explicit value.
 * Use `true` to re-activate a previously soft-deleted product.
 */
/** Update a product's on/off flags: shown in the shop, and sold out. */
export async function updateProductFlags(
  supabase: SupabaseClient,
  id: string,
  patch: { is_active?: boolean; sold_out?: boolean }
): Promise<void> {
  const { error } = await supabase.from('products').update(patch).eq('id', id);
  if (error) throw error;
}

export async function setProductActive(
  supabase: SupabaseClient,
  id: string,
  active: boolean
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ is_active: active })
    .eq('id', id);

  if (error) throw error;
}

// ─── Pure utility functions (exported for property-based testing) ─────────────

/**
 * Filter an array of products to only those with `is_active = true`.
 */
export function filterActiveProducts(products: Product[]): Product[] {
  return products.filter((p) => p.is_active === true);
}

/**
 * Sort an array of products by `createdAt` descending (newest first).
 * Does not mutate the original array.
 */
export function sortByCreatedAtDesc(products: Product[]): Product[] {
  return [...products].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Returns `true` when a product has zero active variants (i.e. is out of stock).
 */
export function isOutOfStock(product: Product): boolean {
  return !product.variants.some((v) => v.is_active === true);
}

/**
 * Build the minimal update payload for a soft-delete operation.
 * Extracted as a pure function so it can be verified independently.
 */
export function buildSoftDeletePayload(_id: string): { is_active: false } {
  return { is_active: false };
}
