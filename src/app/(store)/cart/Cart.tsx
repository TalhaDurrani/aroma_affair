"use client";

import Link from 'next/link';
import Image from 'next/image';
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { formatPKR } from '@/lib/utils';
import { cartQuantityLimit, computeTotals } from '@/lib/pricing';
import { useStoreSettings } from '@/hooks/use-store-settings';
import { useCartSync } from '@/hooks/use-cart-sync';
import { formatSize } from '@/lib/product-display';
import { deliveryEstimate } from '@/lib/delivery';

import type { StoreSettings } from '@/lib/types';

export default function Cart({ initialSettings }: { initialSettings: StoreSettings | null }) {
  const { cart, removeItem, updateQuantity, syncWithProducts, total, itemsCount, isLoaded } = useCart();
  const { settings, error: settingsError } = useStoreSettings(initialSettings);
  useCartSync(syncWithProducts, isLoaded, cart);

  const totals = settings ? computeTotals({ subtotal: total, settings }) : null;
  const threshold = settings?.free_delivery_threshold ?? null;
  const toFree = settings && settings.delivery_fee > 0 && threshold != null ? Math.max(0, threshold - total) : null;

  return (
    <div className="flex flex-col">
      <main className="px-3 md:px-6 flex-1">
        <div className="mx-auto max-w-[1320px] pt-10 md:pt-14 pb-20 md:pb-28">
          <h1 className="t-h1">
            Your <span className="t-script text-velvet text-[1.1em]">bag</span>
            {isLoaded && itemsCount > 0 && (
              <span className="ml-3 align-middle inline-flex h-9 px-3.5 rounded-full bg-white text-base font-medium items-center">
                {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
              </span>
            )}
          </h1>

          {!isLoaded ? null : cart.length === 0 ? (
            <div className="mt-8 card-soft px-6 py-20 text-center">
              <span className="mx-auto w-16 h-16 rounded-full bg-blush text-velvet flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </span>
              <p className="t-h2 mt-6">Your bag is empty.</p>
              <p className="mt-2 text-ink-soft">Find a scent you&rsquo;d like to live with.</p>
              <Link href="/shop" className="btn-dark mt-8">Browse the collection</Link>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 md:gap-6 items-start">
              <ul className="space-y-3">
                {cart.map((item) => {
                  const atMax = typeof item.stock === 'number' && item.quantity >= cartQuantityLimit(item.stock);
                  return (
                    <li key={item.id} className="bg-white rounded-[26px] p-2.5 pr-4 md:pr-6 flex gap-4 md:gap-5 items-center">
                      <Link href={`/product/${item.productId}`} className="relative w-24 h-28 md:w-28 md:h-32 shrink-0 rounded-[20px] overflow-hidden bg-sand">
                        {item.image && <Image src={item.image} alt={item.name} fill sizes="112px" className="object-cover" />}
                      </Link>

                      <div className="flex-1 min-w-0 py-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link href={`/product/${item.productId}`} className="font-semibold text-lg leading-tight hover:text-velvet truncate block">
                              {item.name}
                            </Link>
                            <p className="text-sm text-ink-soft mt-0.5">{formatSize(item.size)} · {formatPKR(item.price)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.name} from bag`}
                            className="icon-btn w-10 h-10 text-ink-soft hover:bg-blush hover:text-velvet"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="inline-flex items-center gap-1 rounded-full bg-sand p-1">
                            <button
                              type="button"
                              aria-label="Remove one"
                              onClick={() => updateQuantity(item.id, -1)}
                              disabled={item.quantity <= 1}
                              className="icon-btn w-9 h-9 bg-white disabled:opacity-40"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center font-semibold tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label="Add one"
                              onClick={() => updateQuantity(item.id, 1)}
                              disabled={atMax}
                              className="icon-btn w-9 h-9 bg-ink text-white disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="font-semibold text-lg">{formatPKR(item.price * item.quantity)}</p>
                        </div>
                        {atMax && <p className="mt-1.5 text-xs text-ink-soft">That&rsquo;s the most you can order right now.</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <aside className="card-soft p-6 md:p-7 lg:sticky lg:top-28">
                <h2 className="t-h2">Summary</h2>

                {toFree != null && totals && (
                  <div className="mt-5 rounded-2xl bg-blush px-4 py-3.5 text-sm text-velvet">
                    {toFree > 0 ? (
                      <>Add <strong>{formatPKR(toFree)}</strong> more for free delivery.</>
                    ) : (
                      <>Your order qualifies for <strong>free delivery</strong>.</>
                    )}
                    {threshold != null && threshold > 0 && (
                      <div className="mt-2.5 h-1.5 rounded-full bg-white overflow-hidden">
                        <div className="h-full rounded-full bg-velvet transition-all duration-500" style={{ width: `${Math.min(100, (total / threshold) * 100)}%` }} />
                      </div>
                    )}
                  </div>
                )}

                <dl className="mt-6 space-y-3 text-[0.95rem]">
                  <div className="flex justify-between">
                    <dt className="text-ink-soft">Subtotal</dt>
                    <dd className="font-medium">{formatPKR(total)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-soft">Delivery</dt>
                    <dd className="font-medium">
                      {totals ? (totals.delivery > 0 ? formatPKR(totals.delivery) : 'Free') : settingsError ? 'See checkout' : 'Loading…'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                    <dt className="text-ink-soft">Estimated delivery</dt>
                    <dd className="font-medium">{deliveryEstimate}</dd>
                  </div>
                  <div className="flex justify-between pt-4 border-t border-ink/10 text-lg">
                    <dt className="font-semibold">Total</dt>
                    <dd className="font-semibold">{totals ? formatPKR(totals.total) : 'Pending'}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-ink-soft">Coupons and gift wrapping are added at checkout.</p>

                <Link href="/checkout" className="btn-dark w-full mt-6 h-[3.75rem] text-base">
                  Checkout <ArrowRight className="w-4 h-4" />
                </Link>
                <Link href="/shipping-returns" className="mt-3 block py-1 text-center text-sm font-medium text-velvet underline underline-offset-4">
                  Delivery &amp; returns
                </Link>
              </aside>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
