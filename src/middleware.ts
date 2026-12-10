import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Admin screens are invisible to everyone but signed-in admins:
 *
 *  - The sign-in page is only served at the secret path in the
 *    ADMIN_LOGIN_PATH environment variable (e.g. /studio-k3v9q2...).
 *    Its real route, /atelier-entry-gate, answers 404 when opened directly.
 *  - /admin and everything under it answers 404 unless the visitor is a
 *    signed-in admin. Nothing redirects to the sign-in page, so the site
 *    never reveals where it is.
 *
 * If ADMIN_LOGIN_PATH is not set, the sign-in page is unreachable.
 */
const LOGIN_ROUTE = '/atelier-entry-gate';

function adminLoginPath(): string | null {
  const value = process.env.ADMIN_LOGIN_PATH?.trim();
  if (!value || !/^\/[A-Za-z0-9_-]{12,}$/.test(value)) return null;
  return value;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loginPath = adminLoginPath();
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isLoginRoute = pathname === LOGIN_ROUTE || pathname.startsWith(`${LOGIN_ROUTE}/`);

  // Public storefront renders do not need a session lookup. Privileged API
  // handlers verify and refresh their own sessions through requireAdmin.
  if (!isAdminPage && !isLoginRoute && pathname !== loginPath) return NextResponse.next();

  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Answer "page not found" while keeping any refreshed session cookies.
  const notFound = () => {
    const res = NextResponse.rewrite(new URL('/__not-found', request.url));
    supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c));
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  };

  // Secret sign-in address -> serve the sign-in page.
  if (loginPath && pathname === loginPath) {
    const res = NextResponse.rewrite(new URL(LOGIN_ROUTE, request.url));
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }

  // The sign-in page's real route is never served directly.
  if (isLoginRoute) {
    return notFound();
  }

  // Refreshes the session cookie when needed.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isAdminPage) {
    if (!user) return notFound();

    const { data: adminRecord } = await supabase
      .from('admins')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (!adminRecord) return notFound();
    supabaseResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
