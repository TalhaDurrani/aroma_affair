import { createClient } from '@/lib/supabase/server';
import { getActiveProducts } from '@/lib/supabase/queries/products';
import { publicPageMetadata } from '@/lib/seo';
import Shop from './Shop';

export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata({
  path: '/shop',
  title: 'Perfume Collection for Women, Men & Unisex',
  description: 'Browse the Aroma Affaire fragrance collection by scent notes. See bottle sizes and prices in Pakistani rupees.',
});

export default async function ShopPage() {
  const products = await getActiveProducts(await createClient()).catch((error) => {
    console.error('Could not load the collection:', error);
    return null;
  });
  return <Shop products={products ?? []} unavailable={products === null} />;
}
