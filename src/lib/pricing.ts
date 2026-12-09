import type { ProductVariant, StoreSettings } from '@/lib/types';

/**
 * Order totals as the shopper sees them before placing the order.
 *
 * Every amount comes from the arguments: fees from `store_settings`,
 * prices from the variants, the discount from a validated coupon. The
 * database repeats this calculation in `create_order_with_stock` and its
 * result is what is charged; keep the two in step.
 */
export interface OrderTotals {
  subtotal: number;
  discount: number;
  delivery: number;
  giftWrap: number;
  total: number;
}

export function computeTotals(opts: {
  subtotal: number;
  settings: StoreSettings;
  couponPercentage?: number;
  giftWrap?: boolean;
}): OrderTotals {
  const { subtotal, settings } = opts;
  const pct = Math.min(100, Math.max(0, opts.couponPercentage ?? 0));
  const discount = Math.floor((subtotal * pct) / 100);
  const freeDelivery =
    settings.free_delivery_threshold !== null &&
    subtotal >= settings.free_delivery_threshold;
  const delivery = freeDelivery ? 0 : settings.delivery_fee;
  const giftWrap = opts.giftWrap ? settings.gift_wrap_fee : 0;
  return {
    subtotal,
    discount,
    delivery,
    giftWrap,
    total: subtotal - discount + delivery + giftWrap,
  };
}

/** Variants a shopper can buy right now. */
export function buyableVariants(variants: ProductVariant[] | undefined, soldOut = false): ProductVariant[] {
  if (soldOut) return [];
  return (variants ?? []).filter((v) => v.is_active && v.stock > 0);
}

/**
 * Lowest and highest price among active variants, or null when the
 * product has none (avoids Math.min() of an empty list = Infinity).
 */
export function priceRange(
  variants: ProductVariant[] | undefined
): { min: number; max: number } | null {
  const prices = (variants ?? []).filter((v) => v.is_active).map((v) => v.price);
  if (prices.length === 0) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}
