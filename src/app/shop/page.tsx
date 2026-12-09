"use client";

import { Suspense, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X, ArrowDownUp } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import type { Category, Product } from '@/lib/types';
import { priceRange } from '@/lib/pricing';
import { FAMILIES, FAMILY_LABEL, isCategory } from '@/lib/families';
import { cn } from '@/lib/utils';

type Sort = 'newest' | 'price-low' | 'price-high';
const SORT_LABEL: Record<Sort, string> = {
  newest: 'Newest',
  'price-low': 'Price: low to high',
  'price-high': 'Price: high to low',
};

export default function ShopPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <Suspense fallback={<ShopSkeleton />}>
        <Shop />
      </Suspense>
      <Footer />
    </div>
  );
}

function Shop() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const familyParam = params.get('family');
  const family: Category | 'All' = isCategory(familyParam) ? familyParam : 'All';

  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<Sort>('newest');

  useEffect(() => {
    // Always live data: a cached copy could show hidden products or old prices.
    localStorage.removeItem('aroma-products-cache');
    fetch('/api/products')
      .then((res) => {
        if (!res.ok) throw new Error('products');
        return res.json();
      })
      .then((data) => {
        setProducts(Array.isArray(data) ? data : []);
        setStatus('ready');
      })
      .catch((err) => {
        console.error('Error fetching products:', err);
        setStatus('error');
      });
  }, []);

  const setFamily = (f: Category | 'All') => {
    const next = new URLSearchParams(params.toString());
    if (f === 'All') next.delete('family');
    else next.set('family', f);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: products.length };
    for (const p of products) c[p.category] = (c[p.category] ?? 0) + 1;
    return c;
  }, [products]);

  const q = query.trim().toLowerCase();
  const shown = products
    .filter((p) => family === 'All' || p.category === family)
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        [...p.topNotes, ...p.middleNotes, ...p.baseNotes].some((n) => n.toLowerCase().includes(q))
    )
    .sort((a, b) => {
      // Products with no live size sort last.
      const pa = priceRange(a.variants)?.min ?? Number.MAX_SAFE_INTEGER;
      const pb = priceRange(b.variants)?.min ?? Number.MAX_SAFE_INTEGER;
      if (sortBy === 'price-low') return pa - pb;
      if (sortBy === 'price-high') return pb - pa;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <main className="px-3 md:px-6 flex-1">
      <div className="mx-auto max-w-[1320px] pt-10 md:pt-14 pb-20 md:pb-28">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="t-label text-velvet">The collection</p>
            <h1 className="t-h1 mt-3">
              {family === 'All' ? (
                <>All <span className="t-script text-velvet text-[1.1em]">fragrances</span></>
              ) : (
                <span className="t-script text-velvet text-[1.15em]">{FAMILY_LABEL[family]}</span>
              )}
            </h1>
          </div>

          <label className="relative block w-full md:w-[380px]">
            <span className="sr-only">Search fragrances</span>
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or note, e.g. oud"
              className="w-full h-14 rounded-full bg-white border border-ink/[0.07] pl-12 pr-12 text-[0.95rem] outline-none focus:border-velvet/50 focus:shadow-[0_0_0_4px_hsl(var(--velvet)/0.1)] transition-shadow [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn w-10 h-10 hover:bg-sand"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </label>
        </header>

        <div className="mt-7 flex flex-wrap items-center gap-x-2 gap-y-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 w-[calc(100%+1.5rem)] md:w-auto md:mx-0 md:px-0 md:flex-1 min-w-0">
            {(['All', ...FAMILIES] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFamily(f)}
                aria-pressed={family === f}
                className="chip"
              >
                {f === 'All' ? 'All' : FAMILY_LABEL[f]}
                {status === 'ready' && (
                  <span className={cn('text-xs tabular-nums', family === f ? 'text-white/60' : 'text-ink-soft')}>
                    {counts[f] ?? 0}
                  </span>
                )}
              </button>
            ))}
          </div>

          <label className="relative shrink-0 md:ml-auto">
            <span className="sr-only">Sort by</span>
            <ArrowDownUp className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as Sort)}
              className="chip appearance-none pl-10 pr-5 cursor-pointer outline-none"
            >
              {(Object.keys(SORT_LABEL) as Sort[]).map((s) => (
                <option key={s} value={s}>{SORT_LABEL[s]}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-8">
          {status === 'loading' && <Grid>{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</Grid>}

          {status === 'error' && (
            <EmptyState title="We couldn’t load the collection." body="Please check your connection and refresh the page." />
          )}

          {status === 'ready' && shown.length === 0 && (
            products.length === 0 ? (
              <EmptyState title="The first editions are still resting." body="Our opening collection will appear here soon." />
            ) : (
              <EmptyState
                title={q ? `Nothing matches “${query.trim()}”.` : 'Nothing in this family yet.'}
                body="Try another note, or browse every fragrance."
                action={
                  <button type="button" className="btn-dark btn-sm" onClick={() => { setQuery(''); setFamily('All'); }}>
                    Show all fragrances
                  </button>
                }
              />
            )
          )}

          {status === 'ready' && shown.length > 0 && (
            <Grid>
              {shown.map((p, i) => (
                <ProductCard key={p.id} product={p} priority={i < 4} />
              ))}
            </Grid>
          )}
        </div>
      </div>
    </main>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">{children}</div>;
}

function CardSkeleton() {
  return (
    <div className="bg-white rounded-[26px] p-2 pb-4 animate-pulse">
      <div className="aspect-[4/5] rounded-[20px] bg-sand" />
      <div className="px-2.5 pt-4 space-y-2">
        <div className="h-3 w-16 rounded-full bg-sand" />
        <div className="h-4 w-3/4 rounded-full bg-sand" />
      </div>
    </div>
  );
}

function ShopSkeleton() {
  return (
    <main className="px-3 md:px-6 flex-1">
      <div className="mx-auto max-w-[1320px] pt-14 pb-28">
        <div className="h-12 w-72 rounded-full bg-sand animate-pulse" />
        <div className="mt-10"><Grid>{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</Grid></div>
      </div>
    </main>
  );
}

function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="card-soft px-6 py-16 md:py-24 text-center">
      <p className="t-h2 max-w-md mx-auto">{title}</p>
      <p className="mt-3 text-ink-soft">{body}</p>
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
