import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Wordmark } from '@/components/layout/Navbar';

/** A rounded velvet panel to close every page. */
export function Footer() {
  return (
    <footer className="px-3 md:px-6 pb-28 md:pb-6 mt-auto">
      <div data-reveal className="velvet-bg text-white rounded-[32px] md:rounded-[40px] mx-auto max-w-[1320px] px-6 md:px-14 pt-14 md:pt-20 pb-8 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-5 space-y-7">
            <p className="t-h1 max-w-sm">
              A scent is the last thing people <span className="t-script text-rose">forget.</span>
            </p>
            <Link href="/shop" className="btn-white">
              Explore the collection <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div className="space-y-4">
              <p className="t-label text-white/45">Shop</p>
              <ul className="space-y-3 text-white/85">
                <li><Link href="/shop" className="hover:text-white">All fragrances</Link></li>
                <li><Link href="/shop?family=Women" className="hover:text-white">Pour Femme</Link></li>
                <li><Link href="/shop?family=Men" className="hover:text-white">Pour Homme</Link></li>
                <li><Link href="/shop?family=Unisex" className="hover:text-white">Shared</Link></li>
              </ul>
            </div>
            <div className="space-y-4">
              <p className="t-label text-white/45">Help</p>
              <ul className="space-y-3 text-white/85">
                <li><Link href="/track-order" className="hover:text-white">Track an order</Link></li>
                <li><Link href="/about" className="hover:text-white">Our story</Link></li>
                <li><Link href="/cart" className="hover:text-white">Your bag</Link></li>
              </ul>
            </div>
            <div className="space-y-4 col-span-2 sm:col-span-1">
              <p className="t-label text-white/45">How it works</p>
              <ul className="space-y-3 text-white/70 text-sm leading-relaxed">
                <li>Cash on delivery across Pakistan</li>
                <li>A call to confirm every order</li>
                <li>Track with the code from checkout</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 md:mt-24 pt-6 border-t border-white/15 flex flex-col sm:flex-row gap-3 sm:items-center justify-between text-sm text-white/55">
          <Wordmark className="text-2xl text-white" />
          <span>© {new Date().getFullYear()} Aroma Affaire · Pakistan</span>
        </div>
      </div>
    </footer>
  );
}
