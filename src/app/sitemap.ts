import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const publicPaths = ['/', '/shop', '/about', '/contact', '/shipping-returns', '/privacy'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = publicPaths.map((path) => ({ url: new URL(path, SITE_URL).href }));
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from('products').select('id').eq('is_active', true);
    if (error) throw error;

    return [
      ...pages,
      ...data.map(({ id }) => ({ url: `${SITE_URL}/product/${encodeURIComponent(id)}` })),
    ];
  } catch (error) {
    console.error('Could not load product URLs for the sitemap:', error);
    return pages;
  }
}
