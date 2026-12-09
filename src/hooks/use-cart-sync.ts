"use client";

import { useEffect, useRef } from 'react';
import { toast } from '@/hooks/use-toast';
import type { Product } from '@/lib/types';

/**
 * On the cart and checkout pages, refresh the bag from live product data
 * once, so prices and stock shown are current. Tells the shopper if
 * anything was removed or reduced.
 */
export function useCartSync(syncWithProducts: (products: Product[]) => string[], ready: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    fetch('/api/products')
      .then((res) => (res.ok ? res.json() : null))
      .then((products) => {
        if (!Array.isArray(products)) return;
        const changed = syncWithProducts(products);
        if (changed.length > 0) {
          toast({
            title: 'Your bag was updated',
            description: `Availability changed for: ${changed.join(', ')}.`,
          });
        }
      })
      .catch(() => {
        // Keep the bag as is; the server re-checks everything at checkout.
      });
  }, [ready, syncWithProducts]);
}
