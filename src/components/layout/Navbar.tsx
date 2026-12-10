"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, PackageSearch, ShoppingBag } from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { cn } from '@/lib/utils';
import { LiquidIndicator } from '@/components/motion/LiquidIndicator';

const PHONE_LINKS = [
  { href: '/', label: 'Home', icon: Home, match: ['/'] },
  { href: '/shop', label: 'Shop', icon: LayoutGrid, match: ['/shop', '/product'] },
  { href: '/track-order', label: 'Track', icon: PackageSearch, match: ['/track-order', '/order-confirmation'] },
  { href: '/cart', label: 'Bag', icon: ShoppingBag, match: ['/cart', '/checkout'] },
];

const LINKS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/shop', label: 'Shop', icon: LayoutGrid },
  { href: '/about', label: 'Our Story', icon: null },
  { href: '/track-order', label: 'Track Order', icon: PackageSearch },
];

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-sans font-semibold tracking-[-0.03em] leading-none', className)}>
      Aroma <span className="t-script text-[1.15em] font-medium">Affaire</span>
    </span>
  );
}

/**
 * Desktop: a floating pill bar with pill links, the active one filled.
 * Phones: a slim top bar plus a floating bottom navigation pill, the way
 * shopping apps do it.
 */
export function Navbar() {
  const { itemsCount } = useCart();
  const bagLabel = `Bag, ${itemsCount} item${itemsCount === 1 ? '' : 's'}`;
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  // The drop moves the moment the item is tapped, not when the next page arrives.
  const routeIndex = PHONE_LINKS.findIndex((l) =>
    l.match.some((m) => (m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`)))
  );
  const [tapped, setTapped] = useState<number | null>(null);
  useEffect(() => setTapped(null), [pathname]);
  const activePhone = tapped ?? routeIndex;

  // Pop the bag count when it changes (not on first load).
  const [bump, setBump] = useState(0);
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (lastCount.current !== null && itemsCount !== lastCount.current) setBump((b) => b + 1);
    lastCount.current = itemsCount;
  }, [itemsCount]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isCurrent = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header className="sticky top-0 z-50 px-3 md:px-6 pt-3 md:pt-4">
        <nav
          aria-label="Main"
          className={cn(
            'mx-auto max-w-[1320px] h-16 md:h-[4.5rem] rounded-full pl-5 pr-2 md:pl-7 flex items-center justify-between transition-shadow duration-300',
            // Phones: velvet glass. Desktop: light glass.
            'max-md:glass-velvet max-md:text-white md:glass-light',
            !scrolled && 'md:shadow-none'
          )}
        >
          <Link href="/" prefetch={false} aria-label="Aroma Affaire, home" className="text-[1.35rem] md:text-[1.5rem]">
            <Wordmark />
          </Link>

          <ul className="hidden md:flex items-center gap-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  prefetch={false}
                  aria-current={(isCurrent(l.href) || (l.href === '/shop' && routeIndex === 1) || (l.href === '/track-order' && routeIndex === 2)) ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center h-11 px-5 rounded-full text-[0.95rem] font-medium transition-colors',
                    (isCurrent(l.href) || (l.href === '/shop' && routeIndex === 1) || (l.href === '/track-order' && routeIndex === 2)) ? 'bg-ink text-white' : 'text-ink hover:bg-ink/[0.06]'
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/cart"
            prefetch={false}
            aria-label={bagLabel}
            className="relative inline-flex items-center gap-2.5 h-12 pl-4 pr-5 max-md:pl-3.5 max-md:pr-3.5 rounded-full max-md:bg-white max-md:text-velvet-deep md:bg-ink text-white font-medium text-[0.95rem] md:hover:bg-velvet transition-colors active:scale-95"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            <span className="hidden sm:inline">Bag</span>
            <span
              key={bump}
              className={cn(
                'min-w-6 h-6 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center',
                'max-md:bg-velvet max-md:text-white md:bg-white/15',
                bump > 0 && 'bump'
              )}
            >
              {itemsCount}
            </span>
          </Link>
        </nav>
      </header>

      {/* Phone navigation: the white drop flows to the tapped item. */}
      <nav
        aria-label="Quick"
        className="md:hidden fixed bottom-4 inset-x-4 z-50 h-[4.25rem] rounded-full bg-ink/90 backdrop-blur-xl p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/10"
      >
        <ul className="relative grid grid-cols-4 h-full gap-1">
          <LiquidIndicator
            active={activePhone}
            className="bg-white shadow-[0_6px_18px_-6px_rgba(255,255,255,0.45)]"
          />
          {PHONE_LINKS.map((l, i) => {
            const Icon = l.icon;
            const active = i === activePhone;
            const isBag = l.href === '/cart';
            return (
              <li key={l.href} data-liquid-item className="relative z-10">
                <Link
                  href={l.href}
                  onNavigate={() => setTapped(i)}
                  prefetch={false}
                  aria-current={i === routeIndex ? 'page' : undefined}
                  aria-label={isBag ? bagLabel : l.label}
                  className={cn(
                    'h-full rounded-full flex items-center justify-center gap-1.5 transition-colors duration-300 active:scale-95',
                    active ? 'text-ink' : 'text-white/75 hover:text-white'
                  )}
                >
                  <span className="relative">
                    <Icon className={cn('w-5 h-5 transition-transform duration-500', active && 'scale-110')} />
                    {isBag && itemsCount > 0 && !active && (
                      <span
                        key={bump}
                        className={cn(
                          'absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose text-white text-[10px] font-bold flex items-center justify-center',
                          bump > 0 && 'bump'
                        )}
                      >
                        {itemsCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-[13px] font-semibold overflow-hidden whitespace-nowrap transition-all duration-500',
                      active ? 'max-w-[4rem] opacity-100' : 'max-w-0 opacity-0'
                    )}
                  >
                    {l.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
