/**
 * Hosts that product and page images may be loaded from. next/image
 * refuses any other host (and the page crashes), so the admin product
 * form only accepts image links on these hosts.
 *
 * The project's own Supabase Storage host is added automatically.
 */
// picsum.photos redirects to fastly.picsum.photos, so both are needed.
const STATIC_HOSTS = ['placehold.co', 'images.unsplash.com', 'picsum.photos', 'fastly.picsum.photos'];

function supabaseHost(): string | null {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : null;
  } catch {
    return null;
  }
}

export const ALLOWED_IMAGE_HOSTS: string[] = [
  ...STATIC_HOSTS,
  ...(supabaseHost() ? [supabaseHost() as string] : []),
];

export function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}
