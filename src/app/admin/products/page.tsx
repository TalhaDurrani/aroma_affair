"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus, Pencil, Loader2, Search, X, ImagePlus, FlaskConical, Eye, EyeOff } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { Product } from '@/lib/types';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { formatPKR, cn } from '@/lib/utils';
import { priceRange } from '@/lib/pricing';
import { FAMILY_LABEL } from '@/lib/families';
import { GlassSelect } from '@/components/ui/glass-select';
import { AdminHeader } from '@/components/admin/AdminShell';
import { ImageUploader, SizePhoto } from '@/components/admin/ImageUploader';
import { formatSize, CONCENTRATION_INFO } from '@/lib/product-display';

const LOW_STOCK_UNITS = 3;

// Price and stock are typed by the admin; nothing is pre-filled.
type VariantForm = { id?: string; size: string; price: string; stock: string; sku: string; is_active: boolean; image_url: string };
const newVariant = (): VariantForm => ({ size: '', price: '', stock: '', sku: '', is_active: true, image_url: '' });
// The size field holds just the number of ml; anything else (e.g. "Gift set") is kept as typed.
const sizeToForm = (size: string) => size.trim().replace(/\s*ml$/i, '');
const sizeFromForm = (size: string) => (/^\d+(\.\d+)?$/.test(size.trim()) ? `${size.trim()} ml` : size.trim());

type Filter = 'all' | 'live' | 'hidden' | 'low';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'low', label: 'Low stock' },
];

const isLow = (p: Product) => p.variants.some((v) => v.is_active && v.stock <= LOW_STOCK_UNITS);

export default function AdminProductsPage() {
  return (
    <Suspense fallback={null}>
      <Products />
    </Suspense>
  );
}

function Products() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(() => {
    const f = params.get('filter');
    return f === 'live' || f === 'hidden' || f === 'low' ? f : 'all';
  });
  const [editor, setEditor] = useState<{ open: boolean; product: Product | null }>({ open: false, product: null });

  const fetchProducts = () => {
    setLoading(true);
    fetch('/api/admin/products')
      .then((res) => res.json())
      .then((data) => Array.isArray(data) && setProducts(data))
      .catch(() => toast({ variant: 'destructive', title: 'Could not load products', description: 'Please refresh the page.' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Deep links from the overview: ?new=1 and ?edit=<id>
  const newParam = params.get('new');
  const editParam = params.get('edit');
  useEffect(() => {
    if (newParam) setEditor({ open: true, product: null });
  }, [newParam]);
  useEffect(() => {
    if (!editParam || loading) return;
    const p = products.find((x) => x.id === editParam);
    if (p) setEditor({ open: true, product: p });
  }, [editParam, loading, products]);

  const closeEditor = () => {
    setEditor((e) => ({ ...e, open: false }));
    if (newParam || editParam) router.replace(pathname, { scroll: false });
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'live' && !p.is_active) return false;
      if (filter === 'hidden' && p.is_active) return false;
      if (filter === 'low' && !isLow(p)) return false;
      if (!q) return true;
      return [p.name, p.description, ...p.topNotes, ...p.middleNotes, ...p.baseNotes].some((t) => t?.toLowerCase().includes(q));
    });
  }, [products, query, filter]);

  const counts: Record<Filter, number> = {
    all: products.length,
    live: products.filter((p) => p.is_active).length,
    hidden: products.filter((p) => !p.is_active).length,
    low: products.filter(isLow).length,
  };

  const setSoldOut = async (product: Product, soldOut: boolean) => {
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sold_out: soldOut }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not update the product.');
      }
      toast({ title: soldOut ? 'Marked sold out' : 'Back in stock', description: product.name });
      setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, sold_out: soldOut } : p)));
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Not saved', description: error.message });
    }
  };

  const setActive = async (product: Product, active: boolean) => {
    if (!active && !confirm(`Hide "${product.name}" from the shop? You can show it again any time.`)) return;
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: active }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not update the product.');
      }
      toast({ title: active ? 'Live in the shop' : 'Hidden from the shop', description: product.name });
      setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, is_active: active } : p)));
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Not saved', description: error.message });
    }
  };

  return (
    <>
      <AdminHeader
        eyebrow="Catalogue"
        title={<>Your <span className="t-script text-velvet text-[1.1em]">fragrances</span></>}
        description="Prices, sizes and stock you set here are what customers see and pay."
        actions={
          <button type="button" onClick={() => setEditor({ open: true, product: null })} className="btn-dark btn-sm">
            <Plus className="w-4 h-4" /> Add a fragrance
          </button>
        }
      />

      <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 md:mx-0 md:px-0">
          {FILTERS.map((f) => (
            <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)} className="chip">
              {f.label}
              <span className={cn('text-xs tabular-nums', filter === f.value ? 'text-white/60' : 'text-ink-soft')}>{counts[f.value]}</span>
            </button>
          ))}
        </div>
        <label className="relative md:w-80">
          <span className="sr-only">Search fragrances</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or note"
            className="w-full h-[2.9rem] rounded-full bg-white border border-ink/[0.07] pl-11 pr-10 outline-none focus:border-velvet/50 focus:ring-4 focus:ring-velvet/10 transition"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn w-8 h-8 hover:bg-sand">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </label>
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[26rem] rounded-[28px] bg-sand animate-pulse" />)}
          </div>
        ) : products.length === 0 ? (
          <div className="card-soft text-center px-6 py-16">
            <span className="mx-auto w-14 h-14 rounded-full bg-blush text-velvet flex items-center justify-center"><FlaskConical className="w-6 h-6" /></span>
            <p className="font-semibold text-lg mt-4">No fragrances yet</p>
            <p className="text-ink-soft mt-1">Add your first one. It appears in the shop as soon as you save it.</p>
            <button type="button" onClick={() => setEditor({ open: true, product: null })} className="btn-dark btn-sm mt-6">
              <Plus className="w-4 h-4" /> Add a fragrance
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="card-soft text-center px-6 py-14">
            <p className="font-semibold">Nothing matches.</p>
            <button type="button" onClick={() => { setQuery(''); setFilter('all'); }} className="btn-outline btn-sm mt-4">Show everything</button>
          </div>
        ) : (
          <div data-stagger className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
            {shown.map((p) => (
              <ProductTile key={p.id} product={p} onEdit={() => setEditor({ open: true, product: p })} onToggle={(v) => setActive(p, v)} onSoldOut={(v) => setSoldOut(p, v)} />
            ))}
          </div>
        )}
      </div>

      <Sheet open={editor.open} onOpenChange={(o) => !o && closeEditor()}>
        <SheetContent className="w-full sm:max-w-[40rem] p-0 border-0 bg-background sm:rounded-l-[32px] flex flex-col">
          {editor.open && (
            <ProductEditor
              key={editor.product?.id ?? 'new'}
              product={editor.product}
              onCancel={closeEditor}
              onSaved={() => {
                closeEditor();
                fetchProducts();
              }}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function ProductTile({
  product: p,
  onEdit,
  onToggle,
  onSoldOut,
}: {
  product: Product;
  onEdit: () => void;
  onToggle: (active: boolean) => void;
  onSoldOut: (soldOut: boolean) => void;
}) {
  const range = priceRange(p.variants);
  const maxStock = Math.max(10, ...p.variants.map((v) => v.stock));
  return (
    <article data-reveal className={cn('card-soft lift p-2 flex flex-col', !p.is_active && 'opacity-80')}>
      <button type="button" onClick={onEdit} className="relative aspect-[4/3] rounded-[22px] overflow-hidden bg-sand text-left group" aria-label={`Edit ${p.name}`}>
        {p.images[0] ? (
          <Image src={p.images[0]} alt="" fill sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover img-zoom" unoptimized />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-ink-soft"><ImagePlus className="w-7 h-7" /></span>
        )}
        <span className="absolute top-3 left-3 flex gap-1.5">
          <span className="glass-light rounded-full h-7 px-3 text-xs font-semibold flex items-center">{FAMILY_LABEL[p.category]}</span>
          {p.concentration && <span className="glass-light rounded-full h-7 px-3 text-xs font-semibold flex items-center">{CONCENTRATION_INFO[p.concentration]?.name ?? p.concentration}</span>}
        </span>
        {p.sold_out && p.is_active && (
          <span className="absolute top-3 right-3 rounded-full h-7 px-3 text-xs font-semibold flex items-center bg-velvet text-white">Sold out</span>
        )}
        {!p.is_active && (
          <span className="absolute top-3 right-3 rounded-full h-7 px-3 text-xs font-semibold flex items-center gap-1 bg-ink text-white">
            <EyeOff className="w-3 h-3" /> Hidden
          </span>
        )}
      </button>

      <div className="px-3 pt-4 pb-2 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-lg leading-tight">{p.name}</h3>
          <span className="text-sm font-semibold text-velvet whitespace-nowrap">
            {range ? (range.min === range.max ? formatPKR(range.min) : `from ${formatPKR(range.min)}`) : 'No live sizes'}
          </span>
        </div>

        <ul className="mt-4 space-y-2.5 flex-1">
          {p.variants.map((v) => (
            <li key={v.id} className={cn('text-sm', !v.is_active && 'opacity-45')}>
              <div className="flex justify-between">
                <span className={cn('font-medium', !v.is_active && 'line-through')}>{formatSize(v.size)} <span className="text-ink-soft font-normal">· {formatPKR(v.price)}</span></span>
                <span className={cn('tabular-nums', v.stock === 0 ? 'text-velvet font-semibold' : v.stock <= LOW_STOCK_UNITS ? 'text-velvet' : 'text-ink-soft')}>
                  {v.stock === 0 ? 'Sold out' : `${v.stock} left`}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-sand overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-700', v.stock <= LOW_STOCK_UNITS ? 'bg-rose' : 'bg-ink/70')}
                  style={{ width: `${Math.min(100, (v.stock / maxStock) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>

        <label className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-sand/70 px-3.5 py-2.5 cursor-pointer select-none">
          <span className="text-sm">
            <span className="font-semibold">Sold out</span>
            <span className="block text-xs text-ink-soft">{p.sold_out ? 'Shown in the shop, can\u2019t be ordered' : 'Customers can order it'}</span>
          </span>
          <input type="checkbox" role="switch" checked={p.sold_out} onChange={(e) => onSoldOut(e.target.checked)} className="peer sr-only" />
          <span className={cn('relative w-11 h-6 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-velvet/15', p.sold_out ? 'bg-velvet' : 'bg-ink/20')}>
            <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', p.sold_out && 'translate-x-5')} />
          </span>
        </label>

        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={onEdit} className="btn-outline btn-sm h-11 flex-1">
            <Pencil className="w-4 h-4" /> Edit
          </button>
          <button
            type="button"
            onClick={() => onToggle(!p.is_active)}
            className={cn('btn btn-sm h-11', p.is_active ? 'bg-sand text-ink hover:bg-blush hover:text-velvet' : 'bg-velvet text-white hover:bg-velvet-deep')}
          >
            {p.is_active ? <><EyeOff className="w-4 h-4" /> Hide</> : <><Eye className="w-4 h-4" /> Show</>}
          </button>
        </div>
      </div>
    </article>
  );
}

/* ---------------- Editor ---------------- */

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="input-label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card-soft p-5 md:p-6">
      <h3 className="font-semibold text-lg flex items-center gap-3">
        <span className="w-7 h-7 rounded-full bg-blush text-velvet text-sm flex items-center justify-center">{step}</span>
        {title}
      </h3>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

/** Type a note and press Enter (or comma) to add it as a tag. */
function NoteInput({ id, label, hint, value, onChange }: { id: string; label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft.split(',').map((t) => t.trim()).filter(Boolean);
    if (parts.length) onChange([...value, ...parts.filter((t) => !value.includes(t))]);
    setDraft('');
  };
  return (
    <div>
      <label htmlFor={id} className="input-label">{label} <span className="font-normal text-ink-soft">· {hint}</span></label>
      <div className="min-h-[3.4rem] rounded-2xl border border-ink/10 bg-white px-2 py-2 flex flex-wrap items-center gap-1.5 focus-within:border-velvet/60 focus-within:ring-4 focus-within:ring-velvet/10 transition">
        {value.map((n) => (
          <span key={n} className="inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full bg-blush text-velvet text-sm font-medium">
            {n}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== n))} aria-label={`Remove ${n}`} className="w-6 h-6 rounded-full hover:bg-white/70 flex items-center justify-center">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={add}
          placeholder={value.length ? '' : 'Type and press Enter'}
          className="flex-1 min-w-[8rem] h-8 px-2 bg-transparent outline-none text-[0.95rem]"
        />
      </div>
    </div>
  );
}

function ProductEditor({ product, onCancel, onSaved }: { product: Product | null; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [category, setCategory] = useState<'Men' | 'Women' | 'Unisex'>(product?.category ?? 'Unisex');
  const [concentration, setConcentration] = useState<'EDP' | 'EDT' | 'Parfum'>(product?.concentration ?? 'EDP');
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [topNotes, setTopNotes] = useState<string[]>(product?.topNotes ?? []);
  const [middleNotes, setMiddleNotes] = useState<string[]>(product?.middleNotes ?? []);
  const [baseNotes, setBaseNotes] = useState<string[]>(product?.baseNotes ?? []);
  const [variants, setVariants] = useState<VariantForm[]>(
    product?.variants.length
      ? product.variants.map((v) => ({ id: v.id, size: sizeToForm(v.size), price: String(v.price), stock: String(v.stock), sku: v.sku || '', is_active: v.is_active !== false, image_url: v.image_url ?? '' }))
      : [newVariant()]
  );
  const [soldOut, setSoldOut] = useState(product?.sold_out ?? false);
  const [saving, setSaving] = useState(false);
  // Save waits while any photo (main or per size) is still uploading.
  const [uploading, setUploading] = useState(false);
  const busyMap = useRef<Record<string, boolean>>({});
  const busyFor = useMemo(() => {
    const cache = new Map<string, (busy: boolean) => void>();
    return (key: string) => {
      if (!cache.has(key)) {
        cache.set(key, (busy) => {
          busyMap.current[key] = busy;
          setUploading(Object.values(busyMap.current).some(Boolean));
        });
      }
      return cache.get(key)!;
    };
  }, []);

  const setVariant = (i: number, patch: Partial<VariantForm>) =>
    setVariants((list) => list.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (images.length === 0) {
      toast({ variant: 'destructive', title: 'Add at least one photo', description: 'The shop needs a photo to show this fragrance.' });
      return;
    }
    setSaving(true);
    const payload = {
      name,
      description,
      category,
      concentration,
      images: images.map((i) => i.trim()).filter(Boolean),
      topNotes,
      middleNotes,
      baseNotes,
      sold_out: soldOut,
      variants: variants.map((v) => ({
        id: v.id,
        size: sizeFromForm(v.size),
        image_url: v.image_url || null,
        price: v.price.trim(),
        stock: v.stock.trim(),
        sku: v.sku || null,
        is_active: v.is_active,
      })),
    };
    try {
      const res = await fetch(product ? `/api/products/${product.id}` : '/api/products', {
        method: product ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not save the product.');
      }
      toast({ title: product ? 'Saved' : 'Added to the shop', description: name });
      onSaved();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Not saved', description: error.message || 'Something went wrong.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-col h-full">
      <div className="px-6 pt-8 pb-5">
        <p className="t-label text-velvet">{product ? 'Edit fragrance' : 'New fragrance'}</p>
        <SheetTitle className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink mt-2">{product ? product.name : 'Add a fragrance'}</SheetTitle>
        <SheetDescription className="text-ink-soft mt-1">Fill in the four parts below, then save.</SheetDescription>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 space-y-4">
        <Section step={1} title="The basics">
          <Field label="Name" htmlFor="p-name">
            <input id="p-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Velvet Oud" className="input-soft" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Family" htmlFor="p-family">
              <GlassSelect
                id="p-family"
                value={category}
                onValueChange={setCategory}
                options={[
                  { value: 'Women', label: 'Women', hint: 'Shown as Pour Femme' },
                  { value: 'Men', label: 'Men', hint: 'Shown as Pour Homme' },
                  { value: 'Unisex', label: 'Unisex', hint: 'Shown as Shared' },
                ]}
              />
            </Field>
            <Field label="Concentration" htmlFor="p-conc">
              <GlassSelect
                id="p-conc"
                value={concentration}
                onValueChange={setConcentration}
                options={(['Parfum', 'EDP', 'EDT'] as const).map((c) => ({
                  value: c,
                  label: CONCENTRATION_INFO[c].name,
                  hint: CONCENTRATION_INFO[c].easy,
                }))}
              />
            </Field>
          </div>
          <label className="flex items-center justify-between gap-4 rounded-2xl bg-sand/70 px-4 py-3 cursor-pointer select-none">
            <span>
              <span className="font-semibold">Sold out</span>
              <span className="block text-sm text-ink-soft">Turn on when you have none to send. It stays in the shop, marked Sold out.</span>
            </span>
            <input type="checkbox" role="switch" checked={soldOut} onChange={(e) => setSoldOut(e.target.checked)} className="peer sr-only" />
            <span className={cn('relative w-11 h-6 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-velvet/15', soldOut ? 'bg-velvet' : 'bg-ink/20')}>
              <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', soldOut && 'translate-x-5')} />
            </span>
          </label>
          <Field label="Description" htmlFor="p-desc" hint="Two or three sentences. Customers see the first lines, then “Read more”.">
            <textarea id="p-desc" required value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="input-soft" />
          </Field>
        </Section>

        <Section step={2} title="Photos">
          <ImageUploader value={images} onChange={setImages} onBusyChange={busyFor('main')} />
        </Section>

        <Section step={3} title="The notes">
          <NoteInput id="n-top" label="Top" hint="first minutes" value={topNotes} onChange={setTopNotes} />
          <NoteInput id="n-mid" label="Heart" hint="the hours after" value={middleNotes} onChange={setMiddleNotes} />
          <NoteInput id="n-base" label="Base" hint="into the night" value={baseNotes} onChange={setBaseNotes} />
        </Section>

        <Section step={4} title="Sizes, prices and stock">
          {variants.map((v, i) => (
            <div key={v.id ?? `new-${i}`} className={cn('rounded-[22px] bg-sand/60 p-3 sm:p-4', !v.is_active && 'opacity-60')}>
              <div className="grid grid-cols-2 sm:grid-cols-[1fr_1.2fr_1fr] gap-3">
                <Field label="Size" htmlFor={`v-size-${i}`}>
                  <div className="relative">
                    <input id={`v-size-${i}`} required value={v.size} onChange={(e) => setVariant(i, { size: e.target.value })} placeholder="50" inputMode="decimal" className="input-soft h-12 pr-11" />
                    {/^\d+(\.\d+)?$/.test(v.size.trim()) || !v.size ? (
                      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-soft">ml</span>
                    ) : null}
                  </div>
                </Field>
                <Field label="Price" htmlFor={`v-price-${i}`}>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-ink-soft">PKR</span>
                    <input id={`v-price-${i}`} required type="number" inputMode="numeric" min={0} step={1} value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} className="input-soft h-12 pl-14" />
                  </div>
                </Field>
                <Field label="In stock" htmlFor={`v-stock-${i}`}>
                  <input id={`v-stock-${i}`} required type="number" inputMode="numeric" min={0} step={1} value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} className="input-soft h-12" />
                </Field>
              </div>
              <div className="mt-3">
                <SizePhoto
                  label={v.size ? formatSize(sizeFromForm(v.size)) : `size ${i + 1}`}
                  value={v.image_url}
                  fallback={images[0]}
                  onChange={(url) => setVariant(i, { image_url: url })}
                  onBusyChange={busyFor(v.id ?? `new-${i}`)}
                />
              </div>
              <div className="mt-3 flex items-center gap-3">
                <input
                  aria-label={`SKU for size ${i + 1} (optional)`}
                  value={v.sku}
                  onChange={(e) => setVariant(i, { sku: e.target.value })}
                  placeholder="SKU (optional)"
                  className="input-soft h-10 text-sm flex-1 min-w-0"
                />
                {v.id ? (
                  // Saved sizes are never deleted (past orders point at them): hide them instead.
                  <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer select-none">
                    <input type="checkbox" checked={v.is_active} onChange={(e) => setVariant(i, { is_active: e.target.checked })} className="peer sr-only" />
                    <span className={cn('relative w-11 h-6 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-velvet/15', v.is_active ? 'bg-velvet' : 'bg-ink/20')}>
                      <span className={cn('absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', v.is_active && 'translate-x-5')} />
                    </span>
                    {v.is_active ? 'On sale' : 'Off'}
                  </label>
                ) : (
                  variants.length > 1 && (
                    <button type="button" onClick={() => setVariants((l) => l.filter((_, idx) => idx !== i))} aria-label="Remove this size" className="icon-btn w-10 h-10 bg-white text-ink-soft hover:text-velvet">
                      <X className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setVariants((l) => [...l, newVariant()])} className="btn-outline btn-sm h-10">
            <Plus className="w-4 h-4" /> Add a size
          </button>
        </Section>
      </div>

      <div className="border-t border-ink/[0.07] bg-background/90 backdrop-blur px-4 sm:px-6 py-4 flex gap-2">
        <button type="button" onClick={onCancel} className="btn-outline btn-sm h-12 flex-1 sm:flex-none">Cancel</button>
        <button type="submit" disabled={saving || uploading} className="btn-dark btn-sm h-12 flex-1">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : uploading ? 'Waiting for photos…' : product ? 'Save changes' : 'Add to the shop'}
        </button>
      </div>
    </form>
  );
}
