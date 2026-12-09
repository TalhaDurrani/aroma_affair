"use client";

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, X, ArrowLeft, ArrowRight, Star, Link2, UploadCloud } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ALLOWED_IMAGE_HOSTS, isAllowedImageUrl } from '@/lib/image-hosts';

const BUCKET = 'product-images';
const MAX_PHOTOS = 10;
const MAX_INPUT_BYTES = 25 * 1024 * 1024; // before compression
const MAX_EDGE = 2000; // px, longest side after resizing
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

type Pending = { id: string; preview: string; name: string };

/** Resize to at most MAX_EDGE px and re-encode as WebP (JPEG if WebP is unsupported). */
async function compress(file: File): Promise<{ blob: Blob; ext: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot prepare images.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode('image/webp', 0.86);
  if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' };
  const jpeg = await encode('image/jpeg', 0.88);
  if (!jpeg) throw new Error('Could not prepare this image.');
  return { blob: jpeg, ext: 'jpg' };
}

function explain(message: string): string {
  if (/bucket not found/i.test(message)) {
    return 'Photo storage is not set up yet. Run the 20261211_product_images_storage.sql migration in Supabase.';
  }
  if (/row-level security|unauthorized|not authorized|jwt/i.test(message)) {
    return 'Your session has expired or this account cannot upload. Sign in again.';
  }
  if (/exceeded|too large|payload/i.test(message)) return 'That photo is too large.';
  return message;
}


/** Check, shrink and upload one photo; returns its public URL. Throws a readable error. */
export async function uploadProductPhoto(file: File): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Use a JPG, PNG or WebP photo.');
  if (file.size > MAX_INPUT_BYTES) throw new Error('Photos up to 25 MB are accepted.');
  const { blob, ext } = await compress(file);
  const path = `products/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new Error(explain(error.message));
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Product photos: drop or choose files (several at once), or paste an
 * image. Photos are resized and compressed in the browser, uploaded to
 * Supabase Storage, and their public links are kept in `value`. The first
 * photo is the one shown in the shop.
 */
export function ImageUploader({
  value,
  onChange,
  onBusyChange,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  /** Told when uploads start and finish, so the form can wait before saving. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState('');

  // Keep the latest list for uploads that finish one after another.
  const latest = useRef(value);
  latest.current = value;

  const room = MAX_PHOTOS - value.length - pending.length;

  const busy = pending.length > 0;
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  const uploadFiles = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    if (room <= 0) {
      toast({ variant: 'destructive', title: `Up to ${MAX_PHOTOS} photos`, description: 'Remove one to add another.' });
      return;
    }
    const batch = images.slice(0, room);
    if (images.length > room) {
      toast({ title: `Only ${room} more photo${room === 1 ? '' : 's'} fit`, description: `A product can have up to ${MAX_PHOTOS}.` });
    }

    await Promise.all(
      batch.map(async (file) => {
        if (!ACCEPTED.includes(file.type)) {
          toast({ variant: 'destructive', title: `${file.name} was skipped`, description: 'Use a JPG, PNG or WebP photo.' });
          return;
        }
        if (file.size > MAX_INPUT_BYTES) {
          toast({ variant: 'destructive', title: `${file.name} is too large`, description: 'Photos up to 25 MB are accepted.' });
          return;
        }
        const id = crypto.randomUUID();
        const preview = URL.createObjectURL(file);
        setPending((p) => [...p, { id, preview, name: file.name }]);
        try {
          const url = await uploadProductPhoto(file);
          // Update the ref at once so uploads finishing together don't overwrite each other.
          latest.current = [...latest.current, url];
          onChange(latest.current);
        } catch (e: any) {
          toast({ variant: 'destructive', title: `${file.name} did not upload`, description: e?.message ?? 'Please try again.' });
        } finally {
          URL.revokeObjectURL(preview);
          setPending((p) => p.filter((x) => x.id !== id));
        }
      })
    );
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const addLink = () => {
    const url = link.trim();
    if (!isAllowedImageUrl(url)) {
      toast({
        variant: 'destructive',
        title: "The shop can't load photos from that site",
        description: `Upload the photo instead, or use an https:// link from ${ALLOWED_IMAGE_HOSTS.join(', ')}.`,
      });
      return;
    }
    if (value.includes(url)) return setLink('');
    onChange([...value, url]);
    setLink('');
    setLinkOpen(false);
  };

  return (
    <div className="space-y-3">
      {(value.length > 0 || pending.length > 0) && (
        <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {value.map((url, i) => (
            <li
              key={url}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dragIndex !== null) move(dragIndex, i);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cn(
                'group relative aspect-square rounded-2xl overflow-hidden bg-sand cursor-grab active:cursor-grabbing ring-offset-2 transition',
                i === 0 && 'ring-2 ring-velvet',
                dragIndex === i && 'opacity-40'
              )}
            >
              <Image src={url} alt={`Photo ${i + 1}`} fill sizes="160px" className="object-cover" unoptimized />
              {i === 0 && (
                <span className="absolute left-1.5 top-1.5 h-6 px-2 rounded-full bg-velvet text-white text-[11px] font-semibold flex items-center gap-1">
                  <Star className="w-3 h-3 fill-current" /> Main
                </span>
              )}
              <button
                type="button"
                onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute right-1.5 top-1.5 w-7 h-7 rounded-full bg-white/90 text-ink flex items-center justify-center shadow hover:bg-blush hover:text-velvet"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Move photo ${i + 1} earlier`}
                  className="w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow disabled:opacity-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                {i !== 0 && (
                  <button
                    type="button"
                    onClick={() => move(i, 0)}
                    className="h-7 px-2.5 rounded-full bg-white/90 text-[11px] font-semibold shadow"
                  >
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === value.length - 1}
                  aria-label={`Move photo ${i + 1} later`}
                  className="w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow disabled:opacity-0"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
          {pending.map((p) => (
            <li key={p.id} className="relative aspect-square rounded-2xl overflow-hidden bg-sand">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img src={p.preview} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50 blur-[1px]" />
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-ink">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-[11px] font-medium">Uploading</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {room > 0 && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
          onDragOver={(e) => {
            e.preventDefault();
            if (dragIndex === null) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (dragIndex === null) uploadFiles(Array.from(e.dataTransfer.files));
          }}
          onPaste={(e) => uploadFiles(Array.from(e.clipboardData.files))}
          className={cn(
            'rounded-[22px] border-2 border-dashed px-5 py-7 text-center cursor-pointer outline-none transition-colors',
            'focus-visible:border-velvet focus-visible:bg-blush/40',
            dragOver ? 'border-velvet bg-blush/60' : 'border-ink/15 bg-white hover:border-velvet/50 hover:bg-blush/30'
          )}
        >
          <span className="mx-auto w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center">
            {dragOver ? <UploadCloud className="w-5 h-5" /> : <ImagePlus className="w-5 h-5" />}
          </span>
          <p className="mt-3 font-semibold">{dragOver ? 'Drop to upload' : 'Add photos'}</p>
          <p className="mt-1 text-sm text-ink-soft">
            Tap to choose, or drag photos here. The bottle, the box, close-ups: several at once is fine.
          </p>
          <p className="mt-1 text-xs text-ink-soft/80">JPG, PNG or WebP · resized for the web automatically · {room} of {MAX_PHOTOS} left</p>
          <input
            ref={input}
            type="file"
            accept={ACCEPTED.join(',')}
            multiple
            hidden
            onChange={(e) => {
              uploadFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
        </div>
      )}

      {value.length > 1 && <p className="text-xs text-ink-soft">Drag photos to reorder. The first one is shown in the shop.</p>}

      {linkOpen ? (
        <div className="flex gap-2">
          <input
            autoFocus
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLink())}
            placeholder="https://…"
            aria-label="Photo link"
            className="input-soft h-11 text-sm flex-1 min-w-0"
          />
          <button type="button" onClick={addLink} className="btn-dark btn-sm h-11">Add</button>
          <button type="button" onClick={() => setLinkOpen(false)} aria-label="Cancel" className="icon-btn bg-white"><X className="w-4 h-4" /></button>
        </div>
      ) : (
        room > 0 && (
          <button type="button" onClick={() => setLinkOpen(true)} className="text-sm text-ink-soft hover:text-velvet inline-flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" /> Or add from a link
          </button>
        )
      )}
    </div>
  );
}

/**
 * One optional photo for a single size (e.g. the 100 ml bottle). Empty
 * means the shop shows the product's main photo, previewed faintly here.
 */
export function SizePhoto({
  value,
  fallback,
  onChange,
  onBusyChange,
  label,
}: {
  value: string;
  fallback?: string;
  onChange: (url: string) => void;
  onBusyChange?: (busy: boolean) => void;
  label: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadProductPhoto(file));
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Photo did not upload', description: e?.message ?? 'Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const shown = value || fallback;
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
        aria-label={value ? `Change the photo for ${label}` : `Add a photo for ${label}`}
        className={cn(
          'relative w-16 h-16 shrink-0 rounded-2xl overflow-hidden bg-white border-2 transition-colors',
          value ? 'border-velvet' : 'border-dashed border-ink/15 hover:border-velvet/50'
        )}
      >
        {shown && <Image src={shown} alt="" fill sizes="64px" className={cn('object-cover', !value && 'opacity-35')} unoptimized />}
        <span className="absolute inset-0 flex items-center justify-center">
          {busy ? <Loader2 className="w-4 h-4 animate-spin text-ink" /> : !value && <ImagePlus className="w-4 h-4 text-ink" />}
        </span>
      </button>
      <div className="min-w-0 text-sm">
        <p className="font-medium">{value ? 'Own photo' : 'Uses the main photo'}</p>
        <div className="flex gap-3 text-ink-soft">
          <button type="button" onClick={() => input.current?.click()} className="hover:text-velvet underline-offset-4 hover:underline">
            {value ? 'Change' : 'Add a photo for this size'}
          </button>
          {value && (
            <button type="button" onClick={() => onChange('')} className="hover:text-velvet underline-offset-4 hover:underline">
              Remove
            </button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED.join(',')}
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
