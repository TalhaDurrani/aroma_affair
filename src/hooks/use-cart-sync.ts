'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import type { CartItem } from '@/hooks/use-cart';
import type { Product } from '@/lib/types';
import { MAX_ORDER_LINES } from '@/lib/pricing';

export function useCartSync(
  syncWithProducts: (products: Product[], checkedProducts: string[]) => string[],
  ready: boolean,
  cart: CartItem[]
) {
  const latest = useRef(cart);
  latest.current = cart;
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!ready) return;
    let controller: AbortController | undefined;
    const refresh = async () => {
      if (controller || document.visibilityState !== 'visible') return;
      const ids = [...new Set(latest.current.slice(0, MAX_ORDER_LINES).map((item) => item.productId))];
      if (!ids.length) {
        setChecking(false);
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      setChecking(true);
      try {
        const response = await fetch(`/api/products?ids=${encodeURIComponent(ids.join(','))}`, { cache: 'no-store', signal });
        if (!response.ok) return;
        const products = await response.json();
        if (signal.aborted || !Array.isArray(products)) return;
        const changed = syncWithProducts(products, ids);
        if (changed.length) {
          toast({ title: 'Your bag was updated', description: `Availability changed for: ${changed.join(', ')}.` });
        }
      } catch {
        // Checkout still validates every item in the database.
      } finally {
        controller = undefined;
        if (!signal.aborted) setChecking(false);
      }
    };
    void refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller?.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [ready, syncWithProducts]);

  return checking;
}
