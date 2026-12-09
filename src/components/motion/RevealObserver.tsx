"use client";

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Fades elements marked `data-reveal` up into view as they scroll in.
 * Content is only hidden once this script runs (html.reveal-on), so pages
 * stay readable if JavaScript fails. Set `--reveal-delay` on an element to
 * stagger it.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('reveal-on');

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-revealed');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    const watch = (scope: ParentNode) =>
      scope.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => io.observe(el));
    watch(document);

    // Product grids and other client content arrive after load.
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLElement) {
            if (n.matches('[data-reveal]')) io.observe(n);
            watch(n);
          }
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}
