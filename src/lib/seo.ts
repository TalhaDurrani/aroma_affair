import type { Metadata } from 'next';
import { BRAND_IMAGES } from '@/lib/brand-images';

export const SITE_NAME = 'Aroma Affaire';
const DEFAULT_SITE_URL = 'https://aroma-affair.vercel.app';

function siteOrigin(value: string | undefined): string {
  if (!value) return DEFAULT_SITE_URL;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.href === `${url.origin}/`) return url.origin;
  } catch {
    // Use the storefront domain if the public origin is malformed.
  }
  return DEFAULT_SITE_URL;
}

export const SITE_URL = siteOrigin(process.env.NEXT_PUBLIC_SITE_URL);

const defaultSocialImage = {
  url: BRAND_IMAGES.stoneStill,
  width: 1300,
  height: 867,
  alt: 'Perfume bottle beside a stone',
};

export function publicPageMetadata({
  path,
  title,
  description,
  image = defaultSocialImage,
}: {
  path: string;
  title: string;
  description: string;
  image?: { url: string; alt: string; width?: number; height?: number };
}): Metadata {
  const canonical = new URL(path, SITE_URL).href;
  const socialTitle = `${title} · ${SITE_NAME}`;
  const images = [{ ...image, url: new URL(image.url, SITE_URL).href }];

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: 'en_PK',
      url: canonical,
      title: socialTitle,
      description,
      images,
    },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images },
  };
}
