import Link from 'next/link';
import { deliveryEstimate, deliveryFeeSummary } from '@/lib/delivery';
import { publicPageMetadata } from '@/lib/seo';
import { readStoreSettings } from '@/lib/supabase/queries/settings';

export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata({
  path: '/shipping-returns',
  title: 'Delivery & Returns',
  description: 'Check perfume delivery charges and estimated timing for Pakistan, find your tracking code and ask about a return.',
});

export default async function ShippingReturnsPage() {
  const settings = await readStoreSettings();

  return (
    <main className="px-3 md:px-6">
      <div className="mx-auto max-w-4xl pt-10 md:pt-14 pb-20 md:pb-28">
        <h1 className="t-h1">Delivery &amp; <span className="t-script text-velvet text-[1.1em]">returns</span></h1>

        <section className="mt-8 card-soft p-6 md:p-8 space-y-4" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="t-h2">Delivery in Pakistan</h2>
          <dl className="divide-y divide-ink/[0.08]">
            <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="font-medium">Delivery fee</dt>
              <dd className="text-ink-soft">{deliveryFeeSummary(settings)}</dd>
            </div>
            <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="font-medium">Estimated delivery</dt>
              <dd className="text-ink-soft">{deliveryEstimate}</dd>
            </div>
          </dl>
          <p className="text-ink-soft leading-relaxed">
            Review the delivery charge in your bag or at checkout. Once you place an order, use the tracking code on your receipt
            to check its status.
          </p>
          <Link href="/track-order" className="btn-outline btn-sm">Track an order</Link>
        </section>

        <section className="mt-5 card-soft p-6 md:p-8 space-y-4" aria-labelledby="returns-heading">
          <h2 id="returns-heading" className="t-h2">Returns and order issues</h2>
          <p className="text-ink-soft leading-relaxed">
            If your order arrives damaged, contains the wrong fragrance or size, or you want to ask about a return, contact us before
            sending anything back. Have your tracking code ready and tell us what happened. Keep the item and its packaging while
            we review your request.
          </p>
          <p className="text-ink-soft leading-relaxed">Support can confirm the available options for your order and any next steps.</p>
          <Link href="/contact" className="btn-dark btn-sm">Contact support</Link>
        </section>
      </div>
    </main>
  );
}
