"use client";

import { useMemo, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Search, X, ArrowDownUp } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import type { Category, Product } from '@/lib/types';
import { compareProducts } from '@/lib/pricing';
import { FAMILIES, FAMILY_LABEL, isCategory } from '@/lib/families';
import { cn } from '@/lib/utils';
import { GlassSelect } from '@/components/ui/glass-select';

type Sort = 'newest' | 'price-low' | 'price-high';
const SORT_LABEL: Record<Sort, string> = {
  newest: 'Newest',
  'price-low': 'Price: low to high',
  'price-high': 'Price: high to low',
};

const COLLECTION_TITLE: Record<Category | 'All', string> = {
  All: 'Shop perfumes',
  Women: 'Perfumes for women',
  Men: 'Perfumes for men',
  Unisex: 'Unisex perfumes',
};

export default function Shop({ products, unavailable }: { products: Product[]; unavailable: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const familyParam = params.get('family');
  const family: Category | 'All' = isCategory(familyParam) ? familyParam : 'All';

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<Sort>('newest');

  const setFamily = (f: Category | 'All') => {
    const next = new URLSearchParams(params.toString());
    if (f === 'All') next.delete('family');
    else next.set('family', f);
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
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
    .sort((a, b) => compareProducts(a, b, sortBy));

  return (
    <main className="px-3 md:px-6 flex-1">
      <div className="mx-auto max-w-[1320px] pt-10 md:pt-14 pb-20 md:pb-28">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="t-h1">{COLLECTION_TITLE[family]}</h1>
            <p className="mt-3 max-w-lg text-ink-soft">
              Explore Aroma Affaire fragrances and find the notes you love, from oud and amber to rose and jasmine.
            </p>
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
                {!unavailable && (
                  <span className={cn('text-xs tabular-nums', family === f ? 'text-white/60' : 'text-ink-soft')}>
                    {counts[f] ?? 0}
                  </span>
                )}
              </button>
            ))}
          </div>

          <GlassSelect
            variant="chip"
            icon={ArrowDownUp}
            ariaLabel="Sort by"
            value={sortBy}
            onValueChange={setSortBy}
            align="end"
            className="shrink-0 md:ml-auto"
            options={(Object.keys(SORT_LABEL) as Sort[]).map((s) => ({ value: s, label: SORT_LABEL[s] }))}
          />
        </div>

        <div className="mt-8">

          {unavailable && (
            <EmptyState title="We couldn’t load the collection." body="Please check your connection and refresh the page." />
          )}

          {!unavailable && shown.length === 0 && (
            products.length === 0 ? (
              <EmptyState title="The collection is being prepared." body="Check back for fragrances from Aroma Affaire." />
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

          {!unavailable && shown.length > 0 && (
            <Grid>
              {shown.map((p, i) => (
                <ProductCard key={p.id} product={p} priority={i < 2} />
              ))}
            </Grid>
          )}
        </div>
      </div>
    </main>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div data-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">{children}</div>;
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
