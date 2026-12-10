"use client";

import Image from 'next/image';
import Link from 'next/link';
import { Plus, Check } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '@/lib/types';
import { formatPKR, cn } from '@/lib/utils';
import { priceRange, buyableVariants } from '@/lib/pricing';
import { FAMILY_LABEL } from '@/lib/families';
import { useCart } from '@/hooks/use-cart';
import { formatSize, concentrationName } from '@/lib/product-display';
import { toast } from '@/hooks/use-toast';

/**
 * A fragrance in a grid: a soft rounded card, the photo filling its top,
 * a round quick-add button in the corner, name and price below.
 * Quick add puts the smallest in-stock size in the bag.
 */
export function ProductCard({
  product,
  className,
  sizes = '(min-width: 1024px) 24vw, (min-width: 640px) 45vw, 50vw',
  priority,
}: {
  product: Product;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const range = priceRange(product.variants);
  const buyable = buyableVariants(product.variants, product.sold_out);
  const quickVariant = [...buyable].sort((a, b) => a.price - b.price)[0];
  const [first, second] = product.images ?? [];

  const quickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!quickVariant) return;
    const added = addItem(product, quickVariant);
    if (added === 0) {
      toast({ variant: 'destructive', title: 'Already in your bag', description: `You have all we can send of ${product.name} right now.` });
      return;
    }
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1600);
    toast({ title: 'Added to your bag', description: `${product.name}, ${formatSize(quickVariant.size)}` });
  };

  return (
    <article
      data-reveal
      className={cn('group lift relative block bg-white rounded-[26px] p-2 pb-4', className)}
    >
      <div className="relative aspect-[4/5] rounded-[20px] overflow-hidden bg-sand">
        {first ? (
          <>
            <Image src={first} alt={product.name} fill sizes={sizes} priority={priority} className="object-cover img-zoom" />
            {second && (
              <Image
                src={second}
                alt=""
                fill
                sizes={sizes}
              className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
              />
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="t-script text-6xl text-ink/15">{product.name.charAt(0)}</span>
          </div>
        )}

        {quickVariant ? (
          <button
            type="button"
            onClick={quickAdd}
            aria-label={`Add ${product.name}, ${formatSize(quickVariant.size)}, to bag`}
            className={cn(
              'icon-btn absolute top-2.5 right-2.5 z-10 shadow-md',
              justAdded ? 'bg-velvet text-white' : 'bg-white/90 backdrop-blur text-ink hover:bg-white'
            )}
          >
            {justAdded ? <Check className="w-[18px] h-[18px]" /> : <Plus className="w-[18px] h-[18px]" />}
          </button>
        ) : (
          <span className="absolute top-3 right-3 h-8 px-3 rounded-full bg-white/90 backdrop-blur text-xs font-semibold flex items-center">
            Sold out
          </span>
        )}

        {product.concentration && (
          <span className="absolute bottom-2.5 left-2.5 h-7 px-3 rounded-full bg-black/35 backdrop-blur-md text-white text-[11px] font-medium flex items-center">
            {concentrationName(product.concentration)}
          </span>
        )}
      </div>

      <div className="px-2.5 pt-3.5">
        <p className="text-[12px] text-ink-soft">{FAMILY_LABEL[product.category] ?? product.category}</p>
        <div className="mt-0.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3">
          <h3 className="font-semibold text-[1.05rem] leading-snug truncate">
            <Link href={`/product/${product.id}`} prefetch={false} className="after:absolute after:inset-0 after:rounded-[26px] focus-visible:after:ring-2 focus-visible:after:ring-velvet">
              {product.name}
            </Link>
          </h3>
          <span className="shrink-0 font-semibold text-velvet text-[0.95rem]">
            {range ? formatPKR(range.min) : '—'}
          </span>
        </div>
      </div>
    </article>
  );
}
