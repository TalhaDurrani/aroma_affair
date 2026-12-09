"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit2, Trash2, ArrowLeft, Loader2, EyeOff, Eye } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Product, ProductVariant } from '@/lib/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { formatPKR } from '@/lib/utils';
import { priceRange } from '@/lib/pricing';
import { GlassSelect } from '@/components/ui/glass-select';

// Price and stock are typed by the admin; nothing is pre-filled.
type VariantForm = { id?: string; size: string; price: string; stock: string; sku: string; is_active: boolean };
const newVariant = (): VariantForm => ({ size: '', price: '', stock: '', sku: '', is_active: true });

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  // Form States
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'Men' | 'Women' | 'Unisex'>('Unisex');
  const [concentration, setConcentration] = useState<'EDP' | 'EDT' | 'Parfum'>('EDP');
  const [images, setImages] = useState<string[]>(['']);
  const [topNotes, setTopNotes] = useState<string[]>(['']);
  const [middleNotes, setMiddleNotes] = useState<string[]>(['']);
  const [baseNotes, setBaseNotes] = useState<string[]>(['']);
  const [variants, setVariants] = useState<VariantForm[]>([newVariant()]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProducts = () => {
    setLoading(true);
    fetch('/api/admin/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setProducts(data);
        }
      })
      .catch(err => toast({ title: 'Error', description: 'Failed to fetch products' }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const resetForm = () => {
    setName('');
    setDescription('');
    setCategory('Unisex');
    setConcentration('EDP');
    setImages(['']);
    setTopNotes(['']);
    setMiddleNotes(['']);
    setBaseNotes(['']);
    setVariants([newVariant()]);
    setEditingProduct(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setModalOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setDescription(product.description);
    setCategory(product.category);
    setConcentration(product.concentration || 'EDP');
    setImages(product.images.length > 0 ? product.images : ['']);
    setTopNotes(product.topNotes.length > 0 ? product.topNotes : ['']);
    setMiddleNotes(product.middleNotes.length > 0 ? product.middleNotes : ['']);
    setBaseNotes(product.baseNotes.length > 0 ? product.baseNotes : ['']);
    setVariants(product.variants.map(v => ({
      id: v.id,
      size: v.size,
      price: String(v.price),
      stock: String(v.stock),
      sku: v.sku || '',
      is_active: v.is_active !== false,
    })));
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const payload = {
      name,
      description,
      category,
      concentration,
      images: images.filter(Boolean),
      topNotes: topNotes.filter(Boolean),
      middleNotes: middleNotes.filter(Boolean),
      baseNotes: baseNotes.filter(Boolean),
      variants: variants.map(v => ({
        id: v.id,
        size: v.size.trim(),
        price: v.price.trim(),
        stock: v.stock.trim(),
        sku: v.sku || null,
        is_active: v.is_active,
      }))
    };

    try {
      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not save the product.');
      }

      toast({
        title: 'Success',
        description: editingProduct ? 'Product updated successfully.' : 'Product created successfully.'
      });
      setModalOpen(false);
      resetForm();
      fetchProducts();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Something went wrong.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetActive = async (product: Product, active: boolean) => {
    if (!active && !confirm(`Hide "${product.name}" from the store? You can show it again later.`)) return;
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
      toast({ title: 'Saved', description: active ? 'Product is live in the store.' : 'Product is hidden from the store.' });
      fetchProducts();
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    }
  };

  const updateArrayField = (idx: number, val: string, setter: React.Dispatch<React.SetStateAction<string[]>>, list: string[]) => {
    const updated = [...list];
    updated[idx] = val;
    setter(updated);
  };

  const addArrayField = (setter: React.Dispatch<React.SetStateAction<string[]>>, list: string[]) => {
    setter([...list, '']);
  };

  const removeArrayField = (idx: number, setter: React.Dispatch<React.SetStateAction<string[]>>, list: string[]) => {
    if (list.length <= 1) return;
    setter(list.filter((_, i) => i !== idx));
  };

  const updateVariantField = (idx: number, field: keyof VariantForm, val: string | boolean) => {
    const updated = [...variants];
    updated[idx] = { ...updated[idx], [field]: val };
    setVariants(updated);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-20 border-b flex items-center px-8 bg-card justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin">
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground" aria-label="Back to dashboard">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-2xl font-headline font-bold">Catalog Management</h1>
        </div>
        <Button onClick={handleOpenCreate} className="rounded-none font-bold uppercase tracking-widest text-xs">
          <Plus className="w-4 h-4 mr-2" /> Add Fragrance
        </Button>
      </header>

      <main className="p-8 container mx-auto space-y-8">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground border border-dashed border-primary/20 bg-card/5">
            <p>No products in your database yet.</p>
            <Button onClick={handleOpenCreate} className="mt-4 rounded-none border border-primary text-primary bg-transparent hover:bg-primary/10">
              Create First Product
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map(product => (
              <Card key={product.id} className="rounded-none border border-primary/10 bg-card overflow-hidden">
                <div className="relative aspect-[4/3] bg-muted">
                  {product.images[0] && (
                    <Image src={product.images[0]} alt={product.name} fill className="object-cover" />
                  )}
                  <div className="absolute top-4 right-4 flex gap-2">
                    <Badge variant="outline" className="bg-background/80 text-[10px] uppercase font-bold tracking-widest">{product.category}</Badge>
                    <Badge variant="outline" className="bg-background/80 text-[10px] uppercase font-bold tracking-widest text-primary">{product.concentration}</Badge>
                    {!product.is_active && (
                      <Badge variant="outline" className="bg-destructive/80 text-white text-[10px] uppercase font-bold tracking-widest">Hidden</Badge>
                    )}
                  </div>
                </div>
                <CardHeader>
                  <CardTitle className="font-headline font-bold text-xl flex items-center justify-between">
                    <span>{product.name}</span>
                    <span className="text-sm font-bold text-primary">
                      {(() => {
                        const range = priceRange(product.variants);
                        if (!range) return 'No active sizes';
                        return range.min === range.max
                          ? formatPKR(range.min)
                          : `${formatPKR(range.min)} - ${formatPKR(range.max)}`;
                      })()}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground line-clamp-2">{product.description}</p>
                  
                  <div className="border-t pt-4 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sizes & Inventory</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {product.variants.map(v => (
                        <div key={v.id} className={`flex justify-between p-2 bg-secondary/10 border border-primary/5 ${v.is_active ? '' : 'opacity-50 line-through'}`}>
                          <span className="font-bold">{v.size} · {formatPKR(v.price)}</span>
                          <span className={`${v.stock === 0 ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                            {v.stock} Units
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-4 border-t">
                    <Button onClick={() => handleOpenEdit(product)} className="flex-1 rounded-none uppercase tracking-widest text-[10px] font-bold h-10 border border-primary/50 text-primary bg-transparent hover:bg-primary/10">
                      <Edit2 className="w-3.5 h-3.5 mr-2" /> Edit Details
                    </Button>
                    {product.is_active ? (
                      <Button onClick={() => handleSetActive(product, false)} variant="ghost" aria-label="Hide from store" title="Hide from store" className="h-10 px-3 border border-destructive/20 text-destructive hover:bg-destructive/10 rounded-none">
                        <EyeOff className="w-4 h-4" />
                      </Button>
                    ) : (
                      <Button onClick={() => handleSetActive(product, true)} variant="ghost" aria-label="Show in store" title="Show in store" className="h-10 px-3 border border-primary/30 text-primary hover:bg-primary/10 rounded-none">
                        <Eye className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl rounded-none border border-primary/20 bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-headline text-2xl font-bold luxury-text-gradient">
              {editingProduct ? 'Edit Fragrance Profile' : 'Add New Fragrance'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveProduct} className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest">Name</Label>
                <Input required value={name} onChange={e => setName(e.target.value)} className="rounded-none h-11" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-category" className="text-[10px] uppercase font-bold tracking-widest">Category</Label>
                <GlassSelect
                  id="product-category"
                  value={category}
                  onValueChange={setCategory}
                  className="h-11 text-sm"
                  options={[
                    { value: 'Women', label: 'Women', hint: 'Shown as Pour Femme' },
                    { value: 'Men', label: 'Men', hint: 'Shown as Pour Homme' },
                    { value: 'Unisex', label: 'Unisex', hint: 'Shown as Shared' },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product-concentration" className="text-[10px] uppercase font-bold tracking-widest">Concentration</Label>
                <GlassSelect
                  id="product-concentration"
                  value={concentration}
                  onValueChange={setConcentration}
                  className="h-11 text-sm"
                  options={[
                    { value: 'EDP', label: 'EDP', hint: 'Eau de Parfum' },
                    { value: 'EDT', label: 'EDT', hint: 'Eau de Toilette' },
                    { value: 'Parfum', label: 'Parfum', hint: 'Extrait' },
                  ]}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest">Images (URLs)</Label>
                <div className="space-y-2">
                  {images.map((img, idx) => (
                    <div key={idx} className="flex gap-2">
                      <Input value={img} onChange={e => updateArrayField(idx, e.target.value, setImages, images)} className="rounded-none h-9 flex-1 text-xs" placeholder="URL Address" />
                      <Button type="button" variant="ghost" aria-label="Remove image" onClick={() => removeArrayField(idx, setImages, images)} className="h-9 px-3 border border-destructive/20 text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={() => addArrayField(setImages, images)} className="h-8 text-[10px] rounded-none uppercase tracking-widest font-bold border border-primary/20">Add Image URL</Button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] uppercase font-bold tracking-widest">Description</Label>
              <Textarea required value={description} onChange={e => setDescription(e.target.value)} className="rounded-none" rows={3} />
            </div>

            {/* Notes Section */}
            <div className="grid grid-cols-3 gap-4 border-t pt-4">
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest">Top Notes</Label>
                {topNotes.map((n, idx) => (
                  <div key={idx} className="flex gap-1">
                    <Input value={n} onChange={e => updateArrayField(idx, e.target.value, setTopNotes, topNotes)} className="rounded-none h-8 text-xs" />
                    <Button type="button" variant="ghost" onClick={() => removeArrayField(idx, setTopNotes, topNotes)} className="h-8 px-2" aria-label="Remove note">x</Button>
                  </div>
                ))}
                <Button type="button" variant="ghost" onClick={() => addArrayField(setTopNotes, topNotes)} className="text-[8px] uppercase tracking-widest font-bold">+ Top Note</Button>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest">Middle Notes</Label>
                {middleNotes.map((n, idx) => (
                  <div key={idx} className="flex gap-1">
                    <Input value={n} onChange={e => updateArrayField(idx, e.target.value, setMiddleNotes, middleNotes)} className="rounded-none h-8 text-xs" />
                    <Button type="button" variant="ghost" onClick={() => removeArrayField(idx, setMiddleNotes, middleNotes)} className="h-8 px-2" aria-label="Remove note">x</Button>
                  </div>
                ))}
                <Button type="button" variant="ghost" onClick={() => addArrayField(setMiddleNotes, middleNotes)} className="text-[8px] uppercase tracking-widest font-bold">+ Mid Note</Button>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] uppercase font-bold tracking-widest">Base Notes</Label>
                {baseNotes.map((n, idx) => (
                  <div key={idx} className="flex gap-1">
                    <Input value={n} onChange={e => updateArrayField(idx, e.target.value, setBaseNotes, baseNotes)} className="rounded-none h-8 text-xs" />
                    <Button type="button" variant="ghost" onClick={() => removeArrayField(idx, setBaseNotes, baseNotes)} className="h-8 px-2" aria-label="Remove note">x</Button>
                  </div>
                ))}
                <Button type="button" variant="ghost" onClick={() => addArrayField(setBaseNotes, baseNotes)} className="text-[8px] uppercase tracking-widest font-bold">+ Base Note</Button>
              </div>
            </div>

            {/* Variants Section */}
            <div className="border-t pt-4 space-y-4">
              <Label className="text-[10px] uppercase font-bold tracking-widest block text-primary font-bold">Product Formats / Variants</Label>
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-4 gap-2 items-end bg-secondary/5 p-3 border border-primary/5">
                  <div>
                    <Label className="text-[8px] uppercase text-muted-foreground font-bold">Size</Label>
                    <Input required value={v.size} onChange={e => updateVariantField(idx, 'size', e.target.value)} className="rounded-none h-8 text-xs" placeholder="e.g. 100ml" />
                  </div>
                  <div>
                    <Label className="text-[8px] uppercase text-muted-foreground font-bold">Price (PKR)</Label>
                    <Input required type="number" min={0} step={1} value={v.price} onChange={e => updateVariantField(idx, 'price', e.target.value)} className="rounded-none h-8 text-xs" />
                  </div>
                  <div>
                    <Label className="text-[8px] uppercase text-muted-foreground font-bold">Stock</Label>
                    <Input required type="number" min={0} step={1} value={v.stock} onChange={e => updateVariantField(idx, 'stock', e.target.value)} className="rounded-none h-8 text-xs" />
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Label className="text-[8px] uppercase text-muted-foreground font-bold">SKU</Label>
                      <Input value={v.sku} onChange={e => updateVariantField(idx, 'sku', e.target.value)} className="rounded-none h-8 text-xs" />
                    </div>
                    {v.id ? (
                      // Saved sizes are never deleted (past orders point at them): hide them instead.
                      <label className="flex flex-col items-center text-[8px] uppercase text-muted-foreground font-bold gap-1 cursor-pointer">
                        Live
                        <input
                          type="checkbox"
                          checked={v.is_active}
                          onChange={e => updateVariantField(idx, 'is_active', e.target.checked)}
                          className="h-4 w-4 accent-primary"
                        />
                      </label>
                    ) : variants.length > 1 && (
                      <Button type="button" variant="ghost" aria-label="Remove size" onClick={() => setVariants(variants.filter((_, i) => i !== idx))} className="h-8 px-2 text-destructive border border-destructive/20 hover:bg-destructive/10">
                        x
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={() => setVariants([...variants, newVariant()])} className="h-9 text-[10px] rounded-none uppercase tracking-widest font-bold border border-primary/20">Add Size Format</Button>
            </div>

            <DialogFooter className="border-t pt-4 gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)} className="rounded-none border h-11 font-bold uppercase tracking-widest text-[10px]">Cancel</Button>
              <Button type="submit" disabled={isSubmitting} className="rounded-none h-11 font-bold uppercase tracking-widest text-[10px]">
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
