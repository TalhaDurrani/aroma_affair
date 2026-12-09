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

// First size the customer can actually buy (live and in stock).
const pickDefaultVariant = (p: Product) => buyableVariants(p.variants)[0]?.id ?? '';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [imageIndex, setImageIndex] = useState(0);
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
          buyableVariants(data.variants).some((v) => v.id === current) ? current : pickDefaultVariant(data)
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
  const selectedVariant = buyableVariants(product.variants).find((v) => v.id === selectedVariantId);
  const outOfStock = buyableVariants(product.variants).length === 0;
  const images = product.images ?? [];
  const hero = images[imageIndex] ?? images[0];
  const description = product.description ?? '';
  const longDescription = description.length > 220;

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    const count = addItem(product, selectedVariant);
    if (count === 0) {
      toast({
        variant: 'destructive',
        title: 'No more available',
        description: `Your bag already has all ${selectedVariant.stock} in stock of ${product.name} (${selectedVariant.size}).`,
      });
      return;
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
    toast({ title: 'Added to your bag', description: `${product.name}, ${selectedVariant.size}` });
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

        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-3 lg:gap-6 p-2 md:p-4 lg:p-6">
          {/* Gallery */}
          <div className="relative">
            <div className="relative aspect-[4/5] sm:aspect-square lg:aspect-[4/5] rounded-[26px] md:rounded-[32px] overflow-hidden bg-black/20">
              {hero ? (
                <Image src={hero} alt={product.name} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="t-script text-8xl text-white/20">{product.name.charAt(0)}</span>
                </div>
              )}

              <div className="absolute top-3 inset-x-3 md:top-4 md:inset-x-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => (window.history.length > 1 ? router.back() : router.push('/shop'))}
                  aria-label="Back"
                  className="icon-btn glass text-white w-12 h-12 hover:bg-white/25"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Link href="/cart" aria-label="Open your bag" className="icon-btn glass text-white w-12 h-12 hover:bg-white/25">
                  <ShoppingBag className="w-5 h-5" />
                </Link>
              </div>

              {images.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 glass rounded-full p-1.5 flex gap-1.5">
                  {images.map((img, idx) => (
                    <button
                      type="button"
                      key={img + idx}
                      onClick={() => setImageIndex(idx)}
                      aria-label={`Show image ${idx + 1} of ${images.length}`}
                      aria-pressed={idx === imageIndex}
                      className={cn(
                        'relative w-11 h-11 rounded-full overflow-hidden ring-2 transition',
                        idx === imageIndex ? 'ring-white' : 'ring-transparent opacity-70 hover:opacity-100'
                      )}
                    >
                      <Image src={img} alt="" fill sizes="44px" className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Details: the frosted panel */}
          <div className="glass rounded-[26px] md:rounded-[32px] text-white p-6 md:p-9 flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="h-8 px-3.5 rounded-full bg-white/[0.12] border border-white/15 text-sm flex items-center">
                {FAMILY_LABEL[product.category] ?? product.category}
              </span>
              {product.concentration && (
                <span className="h-8 px-3.5 rounded-full bg-white/[0.12] border border-white/15 text-sm flex items-center">
                  {product.concentration === 'EDP' ? 'Eau de Parfum' : product.concentration === 'EDT' ? 'Eau de Toilette' : 'Parfum'}
                </span>
              )}
            </div>

            <h1 className="t-h1 mt-5">{product.name}</h1>

            <p className="mt-3 text-2xl font-semibold">
              {selectedVariant ? formatPKR(selectedVariant.price) : outOfStock ? 'Sold out' : 'Choose a size'}
              {selectedVariant && <span className="ml-2 text-base font-normal text-white/60">{selectedVariant.size}</span>}
            </p>

            {description && (
              <div className="mt-7">
                <h2 className="font-semibold text-lg">Description</h2>
                <p className={cn('mt-2 text-white/75 leading-relaxed', !expanded && longDescription && 'line-clamp-3')}>
                  {description}
                </p>
                {longDescription && (
                  <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 font-semibold text-white hover:underline underline-offset-4">
                    {expanded ? 'Read less' : 'Read more'}
                  </button>
                )}
              </div>
            )}

            <div className="mt-7">
              <h2 className="font-semibold text-lg">
                Select size
                {selectedVariant && <span className="font-normal text-white/60"> : {selectedVariant.size}</span>}
              </h2>
              {shownVariants.length === 0 ? (
                <p className="mt-2 text-white/70">This fragrance is currently unavailable.</p>
              ) : (
                <div role="radiogroup" aria-label="Size" className="mt-3 flex flex-wrap gap-2">
                  {shownVariants.map((v) => {
                    const soldOut = v.stock <= 0;
                    const active = selectedVariantId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={soldOut}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={cn(
                          'h-12 min-w-[5.5rem] px-5 rounded-full border text-[0.95rem] font-medium transition-colors flex flex-col items-center justify-center leading-tight',
                          active ? 'bg-white text-ink border-white' : 'border-white/25 text-white hover:border-white/60',
                          soldOut && 'opacity-40 line-through cursor-not-allowed'
                        )}
                      >
                        {v.size}
                        {soldOut && <span className="sr-only"> (sold out)</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {tiers.length > 0 && (
              <div className="mt-7">
                <h2 className="font-semibold text-lg">The notes</h2>
                <dl className="mt-3 space-y-2">
                  {tiers.map((t) => (
                    <div key={t.label} className="rounded-2xl bg-white/[0.07] border border-white/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <dt className="sm:w-48 shrink-0">
                        <span className="font-semibold">{t.label}</span>
                        <span className="text-white/50 text-sm"> · {t.hint}</span>
                      </dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {t.notes.map((n) => (
                          <span key={n} className="h-7 px-3 rounded-full bg-white/[0.12] text-sm flex items-center">{n}</span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="mt-8 lg:mt-auto lg:pt-8">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!selectedVariant}
                className="btn-white w-full h-[3.75rem] text-base"
              >
                {added ? <Check className="w-5 h-5" /> : <ShoppingBag className="w-5 h-5" />}
                {outOfStock ? 'Sold out' : added ? 'Added to your bag' : 'Add to bag'}
              </button>
              <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/65">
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
      <main className="px-3 md:px-6 pt-3 md:pt-5 pb-16 md:pb-24 flex-1">{children}</main>
      <Footer />
    </div>
  );
}
