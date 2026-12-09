"use client";

import { useCallback, useEffect, useState } from 'react';
import { Product, ProductVariant } from '@/lib/types';
import { variantImage } from '@/lib/product-display';

export interface CartItem {
  id: string; // productId + variantId
  productId: string;
  variantId: string;
  name: string;
  size: string;
  price: number;
  quantity: number;
  /** Units in stock when the item was added; the server re-checks at checkout. */
  stock: number;
  image: string;
}

const STORAGE_KEY = 'aroma-cart';
const CHANGE_EVENT = 'aroma-cart-change';

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i) =>
        i &&
        typeof i.variantId === 'string' &&
        typeof i.price === 'number' &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0
    );
  } catch {
    return [];
  }
}

/**
 * Shopping bag kept in localStorage. Every component using this hook sees
 * the same bag: changes are broadcast to the page (and to other tabs via
 * the storage event), so the navbar badge updates straight away.
 */
export function useCart() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const sync = () => setCart(readCart());
    sync();
    setIsLoaded(true);
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const saveCart = useCallback((newCart: CartItem[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newCart));
    setCart(newCart);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  /** Adds up to the available stock. Returns how many units were actually added. */
  const addItem = (product: Product, variant: ProductVariant, quantity: number = 1): number => {
    const current = readCart();
    const cartId = `${product.id}-${variant.id}`;
    const existing = current.find((i) => i.id === cartId);
    const already = existing?.quantity ?? 0;
    const toAdd = Math.max(0, Math.min(quantity, variant.stock - already));
    if (toAdd === 0) return 0;

    if (existing) {
      saveCart(
        current.map((i) =>
          i.id === cartId ? { ...i, quantity: i.quantity + toAdd, stock: variant.stock, price: variant.price } : i
        )
      );
    } else {
      saveCart([
        ...current,
        {
          id: cartId,
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          size: variant.size,
          price: variant.price,
          quantity: toAdd,
          stock: variant.stock,
          image: variantImage(product, variant) ?? '',
        },
      ]);
    }
    return toAdd;
  };

  const removeItem = (cartId: string) => {
    saveCart(readCart().filter((i) => i.id !== cartId));
  };

  const updateQuantity = (cartId: string, delta: number) => {
    saveCart(
      readCart().map((i) => {
        if (i.id !== cartId) return i;
        const max = typeof i.stock === 'number' ? i.stock : i.quantity;
        return { ...i, quantity: Math.min(max, Math.max(1, i.quantity + delta)) };
      })
    );
  };

  const clearCart = () => saveCart([]);

  /**
   * Bring the bag in line with live product data: update prices and stock,
   * cap quantities, and drop sizes that are hidden or sold out.
   * Returns the names of items that were removed or reduced.
   */
  const syncWithProducts = (products: Product[]): string[] => {
    const variants = new Map<string, { product: Product; variant: ProductVariant }>();
    for (const product of products) {
      for (const variant of product.variants) variants.set(variant.id, { product, variant });
    }
    const changed: string[] = [];
    const next: CartItem[] = [];
    for (const item of readCart()) {
      const live = variants.get(item.variantId);
      if (!live || live.product.sold_out || !live.variant.is_active || live.variant.stock <= 0) {
        changed.push(`${item.name} (${item.size})`);
        continue;
      }
      const quantity = Math.min(item.quantity, live.variant.stock);
      if (quantity < item.quantity) changed.push(`${item.name} (${item.size})`);
      next.push({
        ...item,
        price: live.variant.price,
        stock: live.variant.stock,
        image: variantImage(live.product, live.variant) ?? item.image,
        quantity,
      });
    }
    saveCart(next);
    return changed;
  };

  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const itemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return { cart, addItem, removeItem, updateQuantity, clearCart, syncWithProducts, total, itemsCount, isLoaded };
}
