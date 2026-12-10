import type { SupabaseClient } from '@supabase/supabase-js';
import type { Coupon, StoreSettings } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';

const SETTINGS_COLUMNS =
  'delivery_fee, free_delivery_threshold, gift_wrap_fee, max_orders_per_phone_per_day, updated_at';

// ─── Store settings ───────────────────────────────────────────────────────────

export async function getStoreSettings(supabase: SupabaseClient): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from('store_settings')
    .select(SETTINGS_COLUMNS)
    .eq('id', 1)
    .single();
  if (error) throw error;
  return data as StoreSettings;
}

export async function readStoreSettings(): Promise<StoreSettings | null> {
  try {
    return await getStoreSettings(await createClient());
  } catch (error) {
    console.error('Could not load store fees:', error);
    return null;
  }
}

/** Admin only (enforced by RLS). */
export async function updateStoreSettings(
  supabase: SupabaseClient,
  updates: Omit<StoreSettings, 'updated_at'>
): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from('store_settings')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select(SETTINGS_COLUMNS)
    .single();
  if (error) throw error;
  return data as StoreSettings;
}

// ─── Coupons ──────────────────────────────────────────────────────────────────

/** Public: returns the coupon if the code is active and not expired. */
export async function validateCoupon(
  supabase: SupabaseClient,
  code: string
): Promise<{ code: string; discount_percentage: number } | null> {
  const { data, error } = await supabase.rpc('validate_coupon', { p_code: code });
  if (error) throw error;
  return (data as { code: string; discount_percentage: number } | null) ?? null;
}

/** Admin only (enforced by RLS). */
export async function listCoupons(supabase: SupabaseClient): Promise<Coupon[]> {
  const { data, error } = await supabase
    .from('coupons')
    .select('id, code, discount_percentage, is_active, expires_at, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Coupon[];
}

export async function createCoupon(
  supabase: SupabaseClient,
  coupon: Pick<Coupon, 'code' | 'discount_percentage' | 'is_active' | 'expires_at'>
): Promise<Coupon> {
  const { data, error } = await supabase.from('coupons').insert(coupon).select().single();
  if (error) throw error;
  return data as Coupon;
}

export async function updateCoupon(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<Pick<Coupon, 'code' | 'discount_percentage' | 'is_active' | 'expires_at'>>
): Promise<void> {
  const { error } = await supabase.from('coupons').update(updates).eq('id', id);
  if (error) throw error;
}

export async function deleteCoupon(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from('coupons').delete().eq('id', id);
  if (error) throw error;
}
