
"use client";

import { useState, use, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useCart } from '@/hooks/use-cart';
import { toast } from '@/hooks/use-toast';
import { ShoppingBag, ChevronRight, Droplet, ShieldCheck } from 'lucide-react';
import { Product } from '@/lib/types';
import { formatPKR } from '@/lib/utils';
import { buyableVariants } from '@/lib/pricing';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [loading, setLoading] = useState(true);
  const { addItem } = useCart();

  // First size the customer can actually buy (live and in stock).
  const pickDefaultVariant = (p: Product) => buyableVariants(p.variants)[0]?.id ?? '';

  useEffect(() => {
    // 1. Try to find the product in the local products cache first for instant paint
    const cachedData = localStorage.getItem('aroma-products-cache');
    let found = null;
    if (cachedData) {
      try {
        const cachedProducts = JSON.parse(cachedData) as Product[];
        found = cachedProducts.find((p) => p.id === id) || null;
        if (found) {
          setProduct(found);
          setSelectedVariantId(pickDefaultVariant(found));
          setLoading(false);
        }
      } catch (e) {
        console.error(e);
      }
    }

    // 2. Fetch fresh data from DB (API endpoint)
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
        // The cached copy may be stale (e.g. the product was hidden).
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading && !product) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <div className="flex-1 flex items-center justify-center uppercase tracking-widest text-sm">
          Fragrance Not Found
        </div>
      </div>
    );
  }

  // Hidden sizes are not shown at all; sold-out sizes are shown but disabled.
  const shownVariants = product.variants.filter(v => v.is_active);
  const selectedVariant = buyableVariants(product.variants).find(v => v.id === selectedVariantId);
  const outOfStock = buyableVariants(product.variants).length === 0;

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    const added = addItem(product, selectedVariant);
    if (added === 0) {
      toast({
        variant: 'destructive',
        title: 'No more available',
        description: `Your bag already has all ${selectedVariant.stock} in stock of ${product.name} (${selectedVariant.size}).`,
      });
      return;
    }
    toast({
      title: "Added to cart",
      description: `${product.name} (${selectedVariant.size}) has been added.`,
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-12 md:py-24">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground mb-12">
          <Link href="/shop" className="hover:text-primary">Shop</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-foreground">{product.name}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          {/* Images */}
          <div className="space-y-4">
            <div className="relative aspect-square md:aspect-[4/5] overflow-hidden border bg-muted">
              {product.images?.[0] && (
                <Image
                  src={product.images[0]}
                  alt={product.name}
                  fill
                  className="object-cover"
                />
              )}
            </div>
            <div className="grid grid-cols-3 gap-4">
              {product.images?.filter(Boolean).map((img, idx) => (
                <div key={idx} className="relative aspect-square overflow-hidden border cursor-pointer hover:border-primary">
                  <Image src={img} alt={`${product.name} view ${idx}`} fill className="object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Details */}
          <div className="flex flex-col">
            <div className="mb-8">
              <span className="text-primary font-bold uppercase tracking-[0.2em] text-xs mb-2 block">{product.category}</span>
              <h1 className="text-4xl md:text-6xl font-headline font-bold mb-4">{product.name}</h1>
              <p className="text-2xl font-bold text-primary mb-6">
                {selectedVariant ? formatPKR(selectedVariant.price) : 'Out of stock'}
              </p>
              <p className="text-muted-foreground text-lg leading-relaxed mb-8">{product.description}</p>
            </div>

            <div className="space-y-8 mb-10">
              {/* Variant Selection */}
              <div>
                <Label className="uppercase tracking-[0.2em] text-[10px] font-bold mb-4 block">Select Size</Label>
                {shownVariants.length === 0 ? (
                  <p className="text-sm text-muted-foreground">This fragrance is currently unavailable.</p>
                ) : (
                  <RadioGroup
                    value={selectedVariantId}
                    onValueChange={setSelectedVariantId}
                    className="flex flex-wrap gap-4"
                  >
                    {shownVariants.map((v) => {
                      const soldOut = v.stock <= 0;
                      return (
                        <div key={v.id}>
                          <RadioGroupItem value={v.id} id={v.id} disabled={soldOut} className="sr-only" />
                          <Label
                            htmlFor={v.id}
                            className={`px-6 py-3 border text-sm font-bold uppercase tracking-widest transition-all ${
                              soldOut
                                ? 'opacity-40 line-through cursor-not-allowed'
                                : selectedVariantId === v.id
                                  ? 'bg-primary text-primary-foreground border-primary cursor-pointer'
                                  : 'hover:border-primary/50 cursor-pointer'
                            }`}
                          >
                            {v.size}
                            {soldOut && <span className="sr-only"> (sold out)</span>}
                          </Label>
                        </div>
                      );
                    })}
                  </RadioGroup>
                )}
              </div>

              {/* Fragrance Notes */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Top Notes</Label>
                  <p className="text-sm font-medium">{product.topNotes.join(', ')}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Middle Notes</Label>
                  <p className="text-sm font-medium">{product.middleNotes.join(', ')}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Base Notes</Label>
                  <p className="text-sm font-medium">{product.baseNotes.join(', ')}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 mt-auto">
              <Button
                size="lg"
                className="flex-1 h-14 rounded-none uppercase tracking-widest font-bold"
                onClick={handleAddToCart}
                disabled={!selectedVariant}
              >
                <ShoppingBag className="w-5 h-5 mr-2" /> {outOfStock ? 'Out of Stock' : 'Add to Shopping Bag'}
              </Button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
                <ShieldCheck className="w-4 h-4 text-primary" /> Genuine Product
              </div>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
                <Droplet className="w-4 h-4 text-primary" /> Artisan Fragrance
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
