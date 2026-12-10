'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export function StoreRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  const historyDestination = useRef<string | null>(null);

  useEffect(() => {
    const isCatalogue = (path: string) => path === '/' || path === '/shop' || path.startsWith('/product/');

    const refresh = () => {
      if (isCatalogue(pathname) && document.visibilityState === 'visible') router.refresh();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };
    const history = () => {
      const destination = window.location.pathname;
      if (destination !== pathname && isCatalogue(destination)) historyDestination.current = destination;
    };
    if (historyDestination.current === pathname) refresh();
    historyDestination.current = null;

    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', restore);
    window.addEventListener('popstate', history);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('popstate', history);
    };
  }, [pathname, router]);

  return null;
}
