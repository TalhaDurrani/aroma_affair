"use client";

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LayoutDashboard, Receipt, FlaskConical, SlidersHorizontal, Store, LogOut, ChartNoAxesColumn } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { LiquidIndicator } from '@/components/motion/LiquidIndicator';
import { cn } from '@/lib/utils';

export const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders', icon: Receipt },
  { href: '/admin/products', label: 'Products', icon: FlaskConical },
  { href: '/admin/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { href: '/admin/settings', label: 'Fees & coupons', icon: SlidersHorizontal },
];

function useActiveIndex() {
  const pathname = usePathname();
  const route = ADMIN_NAV.findIndex((n) =>
    n.href === '/admin' ? pathname === '/admin' : pathname === n.href || pathname.startsWith(`${n.href}/`)
  );
  const [tapped, setTapped] = useState<number | null>(null);
  useEffect(() => setTapped(null), [pathname]);
  return { route, active: tapped ?? route, setTapped };
}

function useSignOut() {
  const router = useRouter();
  return async () => {
    await supabase.auth.signOut();
    router.replace('/');
    router.refresh();
  };
}

/** A small label that floats out of the capsule on hover or focus. */
function Tip({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 ml-4 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-full glass-light px-3.5 h-9 flex items-center text-sm font-medium text-ink opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0"
    >
      {children}
    </span>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { route, active, setTapped } = useActiveIndex();
  const signOut = useSignOut();

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop: a tall capsule standing on the left edge. */}
      <aside
        aria-label="Admin"
        className="hidden md:flex fixed left-5 top-1/2 -translate-y-1/2 z-40 w-[4.75rem] flex-col items-center gap-3 rounded-full bg-ink py-3 shadow-[0_30px_60px_-24px_rgba(51,16,26,0.6)] ring-1 ring-white/10"
      >
        <Link
          href="/admin"
          aria-label="Aroma Affaire admin"
          className="w-[3.5rem] h-[3.5rem] rounded-full velvet-bg flex items-center justify-center text-white t-script text-[1.9rem] leading-none pb-1"
        >
          A
        </Link>

        <span className="w-6 h-px bg-white/15" aria-hidden="true" />

        <ul className="relative flex flex-col gap-2">
          <LiquidIndicator active={active} axis="y" className="bg-white" />
          {ADMIN_NAV.map((n, i) => {
            const Icon = n.icon;
            const on = i === active;
            return (
              <li key={n.href} data-liquid-item className="relative z-10">
                <Link
                  href={n.href}
                  onClick={() => setTapped(i)}
                  aria-label={n.label}
                  aria-current={i === route ? 'page' : undefined}
                  className={cn(
                    'group relative w-[3.5rem] h-[3.5rem] rounded-full flex items-center justify-center outline-none transition-colors duration-300 active:scale-95',
                    on ? 'text-ink' : 'text-white/65 hover:text-white hover:bg-white/[0.07]'
                  )}
                >
                  <Icon className="w-[1.3rem] h-[1.3rem]" />
                  <Tip>{n.label}</Tip>
                </Link>
              </li>
            );
          })}
        </ul>

        <span className="w-6 h-px bg-white/15" aria-hidden="true" />

        <Link
          href="/"
          aria-label="View the store"
          className="group relative w-[3.5rem] h-[3.5rem] rounded-full flex items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.07] transition-colors"
        >
          <Store className="w-[1.3rem] h-[1.3rem]" />
          <Tip>View the store</Tip>
        </Link>
        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          className="group relative w-[3.5rem] h-[3.5rem] rounded-full flex items-center justify-center text-rose hover:bg-rose/15 transition-colors"
        >
          <LogOut className="w-[1.3rem] h-[1.3rem]" />
          <Tip>Sign out</Tip>
        </button>
      </aside>

      {/* Phones: the same capsule, lying along the bottom. */}
      <nav
        aria-label="Admin"
        className="md:hidden fixed bottom-4 inset-x-4 z-40 h-[4.25rem] rounded-full bg-ink/95 backdrop-blur-xl p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)]"
      >
        <ul className="relative grid grid-cols-5 h-full gap-1">
          <LiquidIndicator active={active} className="bg-white" />
          {ADMIN_NAV.map((n, i) => {
            const Icon = n.icon;
            const on = i === active;
            return (
              <li key={n.href} data-liquid-item className="relative z-10">
                <Link
                  href={n.href}
                  onClick={() => setTapped(i)}
                  aria-label={n.label}
                  aria-current={i === route ? 'page' : undefined}
                  className={cn(
                    'h-full rounded-full flex items-center justify-center transition-colors duration-300',
                    on ? 'text-ink' : 'text-white/70'
                  )}
                >
                  <Icon className="w-5 h-5" />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <main className="md:pl-32 px-3 md:pr-8 pb-28 md:pb-10">
        <div className="mx-auto max-w-[1240px]">{children}</div>
      </main>
    </div>
  );
}

/** Page heading used by every admin screen; phones also get store and sign-out here. */
export function AdminHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const signOut = useSignOut();
  return (
    <header className="pt-6 md:pt-10 pb-6 md:pb-8">
      <div className="md:hidden flex items-center justify-between mb-6">
        <span className="font-semibold tracking-[-0.03em]">
          Aroma <span className="t-script text-[1.15em] font-medium">Affaire</span>
          <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-[0.14em] text-velvet">Admin</span>
        </span>
        <div className="flex gap-2">
          <Link href="/" aria-label="View the store" className="icon-btn bg-white"><Store className="w-4 h-4" /></Link>
          <button type="button" onClick={signOut} aria-label="Sign out" className="icon-btn bg-white text-velvet"><LogOut className="w-4 h-4" /></button>
        </div>
      </div>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          {eyebrow && <p className="t-label text-velvet">{eyebrow}</p>}
          <h1 className="t-h1 mt-2">{title}</h1>
          {description && <p className="mt-2 text-ink-soft max-w-xl">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
