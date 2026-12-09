import type { SupabaseClient } from '@supabase/supabase-js';
import { nanoid } from 'nanoid';
import type { WishlistItem } from '@/lib/types';

// ─── Query functions ──────────────────────────────────────────────────────────

/**
 * Returns an array of product IDs in the given user's wishlist.
 * Lightweight — fetches only the `product_id` column.
 */
export async function getWishlistProductIds(
  supabase: SupabaseClient,
  userId: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from('wishlists')
    .select('product_id')
    .eq('user_id', userId);

  if (error) throw error;
  if (!data) return [];

  return data.map((row: { product_id: string }) => row.product_id);
}

/**
 * Returns the user's wishlist items with full joined product data.
 * Each item includes the related `products` record.
 */
export async function getWishlistWithProducts(
  supabase: SupabaseClient,
  userId: string
): Promise<WishlistItem[]> {
  const { data, error } = await supabase
    .from('wishlists')
    .select('*, products(*)')
    .eq('user_id', userId);

  if (error) throw error;
  if (!data) return [];

  return data as WishlistItem[];
}

/**
 * Adds a product to the user's wishlist.
 * Generates a nanoid for the new row's primary key.
 */
export async function addToWishlist(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<void> {
  const { error } = await supabase.from('wishlists').insert({
    id: nanoid(),
    user_id: userId,
    product_id: productId,
  });

  if (error) throw error;
}

/**
 * Removes a product from the user's wishlist.
 * Matches on both `user_id` and `product_id` to scope the delete correctly.
 */
export async function removeFromWishlist(
  supabase: SupabaseClient,
  userId: string,
  productId: string
): Promise<void> {
  const { error } = await supabase
    .from('wishlists')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) throw error;
}
