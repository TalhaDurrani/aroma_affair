'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackStoreEvent } from '@/lib/analytics-client';

export function StoreAnalytics() {
  const path = usePathname();
  const lastPath = useRef('');

  useEffect(() => {
    if (lastPath.current === path) return;
    lastPath.current = path;
    trackStoreEvent('page_view');
  }, [path]);

  useEffect(() => {
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.origin !== location.origin || link.pathname === location.pathname) return;
      if (link.pathname === '/shop') trackStoreEvent('shop_click');
      if (link.pathname.startsWith('/product/')) trackStoreEvent('product_click');
    };
    document.addEventListener('click', click, { capture: true });
    return () => document.removeEventListener('click', click, { capture: true });
  }, []);

  return null;
}
