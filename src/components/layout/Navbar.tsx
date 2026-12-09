"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Home, LayoutGrid, PackageSearch, ShoppingBag } from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { cn } from '@/lib/utils';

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
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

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
            'glass-light',
            !scrolled && 'shadow-none'
          )}
        >
          <Link href="/" aria-label="Aroma Affaire, home" className="text-[1.35rem] md:text-[1.5rem]">
            <Wordmark />
          </Link>

          <ul className="hidden md:flex items-center gap-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isCurrent(l.href) ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center h-11 px-5 rounded-full text-[0.95rem] font-medium transition-colors',
                    isCurrent(l.href) ? 'bg-ink text-white' : 'text-ink hover:bg-ink/[0.06]'
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/cart"
            aria-label={`Bag, ${itemsCount} item${itemsCount === 1 ? '' : 's'}`}
            className="relative inline-flex items-center gap-2.5 h-12 pl-4 pr-5 rounded-full bg-ink text-white font-medium text-[0.95rem] hover:bg-velvet transition-colors"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            <span className="hidden sm:inline">Bag</span>
            <span className="min-w-6 h-6 px-1.5 rounded-full bg-white/15 text-xs font-semibold flex items-center justify-center">
              {itemsCount}
            </span>
          </Link>
        </nav>
      </header>

      {/* Phone navigation */}
      <nav
        aria-label="Quick"
        className="md:hidden fixed bottom-4 inset-x-4 z-50 h-[4.25rem] rounded-full bg-ink/95 backdrop-blur-xl px-2 flex items-center justify-between shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)]"
      >
        {[...LINKS.filter((l) => l.icon), { href: '/cart', label: 'Bag', icon: ShoppingBag }].map((l) => {
          const Icon = l.icon!;
          const active = isCurrent(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? 'page' : undefined}
              aria-label={l.href === '/cart' ? `Bag, ${itemsCount} items` : l.label}
              className={cn(
                'relative h-[3.25rem] rounded-full flex items-center justify-center gap-2 transition-all duration-300',
                active ? 'bg-white text-ink px-5' : 'text-white/80 w-[3.25rem] bg-white/[0.08]'
              )}
            >
              <Icon className="w-5 h-5" />
              {active && <span className="text-sm font-semibold">{l.label}</span>}
              {l.href === '/cart' && itemsCount > 0 && !active && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose text-white text-[10px] font-bold flex items-center justify-center">
                  {itemsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
