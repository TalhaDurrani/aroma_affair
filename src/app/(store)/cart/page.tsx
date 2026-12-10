import type { Metadata } from 'next';
import { readStoreSettings } from '@/lib/supabase/queries/settings';
import Cart from './Cart';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your bag',
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  return <Cart initialSettings={await readStoreSettings()} />;
}
