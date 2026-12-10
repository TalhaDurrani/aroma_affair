import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { isAllowedImageUrl } from '@/lib/image-hosts';
import { buyableVariants } from '@/lib/pricing';
import { concentrationName, formatSize, variantImage } from '@/lib/product-display';
import { publicPageMetadata, SITE_URL } from '@/lib/seo';
import { createClient } from '@/lib/supabase/server';
import { getPublicProduct } from '@/lib/supabase/queries/products';
import { getStoreSettings } from '@/lib/supabase/queries/settings';
import type { Product } from '@/lib/types';
import { isUuid } from '@/lib/validation';
import ProductDetail from './ProductDetail';

export const dynamic = 'force-dynamic';

type ProductPageProps = { params: Promise<{ id: string }> };

const getStoreClient = cache(createClient);
const getProduct = cache(async (id: string) => getPublicProduct(await getStoreClient(), id));

function productImages(product: Product): string[] {
  const defaultVariant = buyableVariants(product.variants, product.sold_out)[0];
  const images = [variantImage(product, defaultVariant), ...product.images];

  return [...new Set(images
    .filter((image): image is string => Boolean(image && (
      /^\/(?![\\/])/.test(image) || isAllowedImageUrl(image)
    )))
    .map((image) => new URL(image, SITE_URL).href))];
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = isUuid(id) ? await getProduct(id) : null;
  if (!product) return { title: 'Fragrance unavailable', robots: { index: false } };

  const concentration = concentrationName(product.concentration);
  const image = productImages(product)[0];
  return publicPageMetadata({
    path: `/product/${product.id}`,
    title: concentration ? `${product.name} – ${concentration}` : product.name,
    description: product.description?.trim() ||
      `Discover ${product.name} from Aroma Affaire. Explore its fragrance notes and bottle sizes, with delivery across Pakistan.`,
    image: image ? { url: image, alt: product.name } : undefined,
  });
}

function productStructuredData(product: Product) {
  // Use the size shown on first load, whose price and stock match the page.
  const variant = buyableVariants(product.variants, product.sold_out)[0];
  const images = productImages(product);
  const url = `${SITE_URL}/product/${product.id}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    url,
    description: product.description?.trim() || undefined,
    image: images.length ? images : undefined,
    size: variant && formatSize(variant.size),
    offers: variant && {
      '@type': 'Offer',
      url,
      price: variant.price,
      priceCurrency: 'PKR',
      availability: 'https://schema.org/InStock',
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const [product, settings] = await Promise.all([
    getProduct(id),
    getStoreClient().then(getStoreSettings).catch((error) => {
      console.error('Could not load store fees:', error);
      return null;
    }),
  ]);
  if (!product) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productStructuredData(product)).replace(/</g, '\\u003c') }}
      />
      <ProductDetail
        key={product.id}
        product={product}
        deliverySettings={settings && {
          delivery_fee: settings.delivery_fee,
          free_delivery_threshold: settings.free_delivery_threshold,
        }}
      />
    </>
  );
}
