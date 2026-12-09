"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ShoppingBag, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useCart } from '@/hooks/use-cart';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/shop', label: 'Shop' },
  { href: '/about', label: 'Heritage' },
  { href: '/track-order', label: 'Track Order' },
];

export function Navbar() {
  const { itemsCount } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav
      aria-label="Main"
      className={cn(
        "fixed top-0 z-50 w-full transition-all duration-700",
        scrolled ? "glass-nav h-16" : "bg-transparent h-24"
      )}
    >
      <div className="container mx-auto px-6 h-full flex items-center justify-between">
        <div className="flex items-center gap-12">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden text-foreground" aria-label="Open menu">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetTitle className="font-headline text-xl mb-8">Aroma Affaire</SheetTitle>
              <ul className="space-y-6 text-xs font-bold tracking-ultra uppercase">
                {LINKS.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={() => setMenuOpen(false)} className="hover:text-primary transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/cart" onClick={() => setMenuOpen(false)} className="hover:text-primary transition-colors">
                    Shopping Bag{itemsCount > 0 ? ` (${itemsCount})` : ''}
                  </Link>
                </li>
              </ul>
            </SheetContent>
          </Sheet>
          <div className="hidden md:flex items-center gap-8 text-[10px] font-bold tracking-ultra uppercase">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-primary transition-colors">
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <Link href="/" className="absolute left-1/2 -translate-x-1/2" aria-label="Aroma Affaire home">
          <span className={cn(
            "block font-headline font-bold transition-all duration-700 leading-none",
            scrolled ? "text-xl tracking-tighter" : "text-2xl md:text-3xl tracking-[-0.05em]"
          )}>
            <span className="luxury-text-gradient">AROMA</span> <span className="text-foreground/80">AFFAIRE</span>
          </span>
        </Link>

        <div className="flex items-center gap-1 md:gap-4">
          <Button asChild variant="ghost" size="icon" className="relative group text-foreground">
            <Link href="/cart" aria-label={`Shopping bag, ${itemsCount} item${itemsCount === 1 ? '' : 's'}`}>
              <ShoppingBag className="w-4 h-4 group-hover:text-primary transition-colors" />
              {itemsCount > 0 && (
                <span aria-hidden="true" className="absolute top-1 right-1 bg-primary text-black text-[8px] font-bold rounded-none px-1 h-3 flex items-center justify-center">
                  {itemsCount}
                </span>
              )}
            </Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
