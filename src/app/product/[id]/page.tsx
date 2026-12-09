"use client";

import { useState, use, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShoppingBag, Check, Truck, Banknote } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { useCart } from '@/hooks/use-cart';
import { toast } from '@/hooks/use-toast';
import type { Product } from '@/lib/types';
import { formatPKR, cn } from '@/lib/utils';
import { buyableVariants } from '@/lib/pricing';
import { FAMILY_LABEL } from '@/lib/families';
import { formatSize, variantImage, CONCENTRATION_INFO } from '@/lib/product-display';

// First size the customer can actually buy (live and in stock).
const pickDefaultVariant = (p: Product) => buyableVariants(p.variants, p.sold_out)[0]?.id ?? '';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [pickedImage, setPickedImage] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [added, setAdded] = useState(false);
  const { addItem } = useCart();

  useEffect(() => {
    // Always live data: hidden products and old prices must not show.
    fetch(`/api/products/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((data: Product) => {
        setProduct(data);
        // Fresh data wins: keep the current choice only if it is still buyable.
        setSelectedVariantId((current) =>
          buyableVariants(data.variants, data.sold_out).some((v) => v.id === current) ? current : pickDefaultVariant(data)
        );
      })
      .catch((err) => {
        console.error(err);
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading && !product) {
    return (
      <Shell>
        <div className="mx-auto max-w-[1320px] grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="aspect-square rounded-[32px] bg-sand" />
          <div className="rounded-[32px] bg-sand min-h-[420px]" />
        </div>
      </Shell>
    );
  }

  if (!product) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl card-soft text-center px-6 py-20">
          <p className="t-h2">This fragrance isn&rsquo;t available.</p>
          <p className="mt-3 text-ink-soft">It may have been retired from the collection.</p>
          <Link href="/shop" className="btn-dark btn-sm mt-8">Browse the collection</Link>
        </div>
      </Shell>
    );
  }

  // Hidden sizes are not shown at all; sold-out sizes are shown but disabled.
  const shownVariants = product.variants.filter((v) => v.is_active);
  const buyable = buyableVariants(product.variants, product.sold_out);
  const selectedVariant = buyable.find((v) => v.id === selectedVariantId);
  const outOfStock = buyable.length === 0;
  const images = product.images ?? [];
  // A thumbnail the shopper tapped wins; otherwise the chosen size's photo.
  const hero = (pickedImage !== null ? images[pickedImage] : undefined) ?? variantImage(product, selectedVariant);
  const description = product.description ?? '';
  const longDescription = description.length > 140;
  const conc = product.concentration ? CONCENTRATION_INFO[product.concentration] : null;

  const chooseSize = (variantId: string) => {
    setSelectedVariantId(variantId);
    setPickedImage(null);
  };

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    const count = addItem(product, selectedVariant);
    if (count === 0) {
      toast({
        variant: 'destructive',
        title: 'Already in your bag',
        description: `You have all we can send of ${product.name} (${formatSize(selectedVariant.size)}) right now.`,
      });
      return;
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
    toast({ title: 'Added to your bag', description: `${product.name}, ${formatSize(selectedVariant.size)}` });
  };

  const tiers = [
    { label: 'Top', hint: 'first minutes', notes: product.topNotes },
    { label: 'Heart', hint: 'the hours after', notes: product.middleNotes },
    { label: 'Base', hint: 'into the night', notes: product.baseNotes },
  ].filter((t) => t.notes?.length);

  return (
    <Shell>
      <div className="relative mx-auto max-w-[1320px] rounded-[32px] md:rounded-[40px] overflow-hidden velvet-bg isolate">
        {/* The product's own photo, blurred, tints the whole stage. */}
        {hero && (
          <Image src={hero} alt="" fill sizes="100vw" className="object-cover scale-125 blur-3xl opacity-45 -z-10" aria-hidden="true" />
        )}

        {/* On laptops and up the whole product fits one screen. */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-3 lg:gap-5 p-2 md:p-3 lg:p-4 lg:h-[calc(100svh-8.5rem)] lg:min-h-[560px] lg:max-h-[860px]">
          {/* Gallery */}
          <div className="relative aspect-square sm:aspect-[5/4] lg:aspect-auto lg:h-full rounded-[26px] md:rounded-[30px] overflow-hidden bg-black/20">
            {hero ? (
              <Image key={hero} src={hero} alt={product.name} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover animate-[page-fade_0.4s_ease-out]" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="t-script text-8xl text-white/20">{product.name.charAt(0)}</span>
              </div>
            )}

            <div className="absolute top-3 inset-x-3 flex justify-between">
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? router.back() : router.push('/shop'))}
                aria-label="Back"
                className="icon-btn glass text-white w-11 h-11 hover:bg-white/25"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <Link href="/cart" aria-label="Open your bag" className="icon-btn glass text-white w-11 h-11 hover:bg-white/25">
                <ShoppingBag className="w-5 h-5" />
              </Link>
            </div>

            {product.sold_out && (
              <span className="absolute top-4 left-1/2 -translate-x-1/2 h-9 px-4 rounded-full bg-white text-ink text-sm font-semibold flex items-center">
                Sold out
              </span>
            )}

            {images.length > 1 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 glass rounded-full p-1.5 flex gap-1.5 max-w-[calc(100%-1.5rem)] overflow-x-auto">
                {images.map((img, idx) => (
                  <button
                    type="button"
                    key={img + idx}
                    onClick={() => setPickedImage(idx)}
                    aria-label={`Show image ${idx + 1} of ${images.length}`}
                    aria-pressed={img === hero}
                    className={cn(
                      'relative shrink-0 w-10 h-10 rounded-full overflow-hidden ring-2 transition',
                      img === hero ? 'ring-white' : 'ring-transparent opacity-70 hover:opacity-100'
                    )}
                  >
                    <Image src={img} alt="" fill sizes="40px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details: the frosted panel */}
          <div className="glass rounded-[26px] md:rounded-[30px] text-white p-5 md:p-7 flex flex-col lg:overflow-y-auto">
            <div className="flex items-center gap-2 flex-wrap text-[13px]">
              <span className="h-7 px-3 rounded-full bg-white/[0.12] border border-white/15 flex items-center">
                {FAMILY_LABEL[product.category] ?? product.category}
              </span>
              {conc && (
                <span className="h-7 px-3 rounded-full bg-white/[0.12] border border-white/15 flex items-center gap-1.5" title={conc.easy}>
                  {conc.name}
                  <span className="text-white/55">· {conc.easy}</span>
                </span>
              )}
            </div>

            <h1 className="mt-3 text-[2.1rem] md:text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.03em]">{product.name}</h1>

            <p className="mt-2 text-xl font-semibold">
              {selectedVariant ? formatPKR(selectedVariant.price) : outOfStock ? 'Sold out' : 'Choose a size'}
              {selectedVariant && <span className="ml-2 text-sm font-normal text-white/60">{formatSize(selectedVariant.size)}</span>}
            </p>

            {description && (
              <div className="mt-4">
                <p className={cn('text-[0.95rem] text-white/75 leading-relaxed', !expanded && longDescription && 'line-clamp-2')}>
                  {description}
                </p>
                {longDescription && (
                  <button type="button" onClick={() => setExpanded((v) => !v)} className="text-sm font-semibold text-white hover:underline underline-offset-4">
                    {expanded ? 'Read less' : 'Read more'}
                  </button>
                )}
              </div>
            )}

            <div className="mt-5">
              <h2 className="text-sm font-semibold text-white/80">Size</h2>
              {shownVariants.length === 0 ? (
                <p className="mt-2 text-white/70">This fragrance is currently unavailable.</p>
              ) : (
                <div role="radiogroup" aria-label="Size" className="mt-2 flex flex-wrap gap-2">
                  {shownVariants.map((v) => {
                    const soldOut = product.sold_out || v.stock <= 0;
                    const active = selectedVariantId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={soldOut}
                        onClick={() => chooseSize(v.id)}
                        className={cn(
                          'h-11 min-w-[5.25rem] px-4 rounded-full border text-[0.95rem] font-medium transition-colors',
                          active ? 'bg-white text-ink border-white' : 'border-white/25 text-white hover:border-white/60',
                          soldOut && 'opacity-40 line-through cursor-not-allowed'
                        )}
                      >
                        {formatSize(v.size)}
                        {soldOut && <span className="sr-only"> (sold out)</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {tiers.length > 0 && (
              <div className="mt-5">
                <h2 className="text-sm font-semibold text-white/80">The notes</h2>
                <dl className="mt-2 rounded-2xl bg-white/[0.07] border border-white/10 divide-y divide-white/10">
                  {tiers.map((t) => (
                    <div key={t.label} className="px-3.5 py-2 flex items-center gap-3">
                      <dt className="w-[4.5rem] shrink-0 text-sm">
                        <span className="font-semibold">{t.label}</span>
                        <span className="sr-only">, {t.hint}</span>
                      </dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {t.notes.map((n) => (
                          <span key={n} className="h-6 px-2.5 rounded-full bg-white/[0.12] text-[13px] flex items-center">{n}</span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="mt-6 lg:mt-auto lg:pt-5">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!selectedVariant}
                className="btn-white w-full h-14 text-base"
              >
                {added ? <Check className="w-5 h-5" /> : <ShoppingBag className="w-5 h-5" />}
                {outOfStock ? 'Sold out' : added ? 'Added to your bag' : 'Add to bag'}
              </button>
              <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-1.5 text-[13px] text-white/65">
                <span className="flex items-center gap-2"><Banknote className="w-4 h-4" /> Cash on delivery</span>
                <span className="flex items-center gap-2"><Truck className="w-4 h-4" /> Delivered across Pakistan</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="px-3 md:px-6 pt-3 md:pt-4 pb-16 md:pb-20 flex-1">{children}</main>
      <Footer />
    </div>
  );
}
