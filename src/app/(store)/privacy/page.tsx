import Link from 'next/link';
import { publicPageMetadata } from '@/lib/seo';

export const metadata = publicPageMetadata({
  path: '/privacy',
  title: 'Privacy Policy',
  description: 'Learn how Aroma Affaire uses your order details, contact information and browser storage when you shop for perfume.',
});

export default function PrivacyPage() {
  return (
    <main className="px-3 md:px-6">
      <article className="mx-auto max-w-4xl pt-10 md:pt-14 pb-20 md:pb-28">
        <h1 className="t-h1">Privacy <span className="t-script text-velvet text-[1.1em]">policy</span></h1>
        <div className="mt-8 card-soft p-6 md:p-8 space-y-8 text-ink-soft leading-relaxed">
          <section aria-labelledby="order-details">
            <h2 id="order-details" className="t-h2 text-ink">Order details</h2>
            <p className="mt-3">
              At checkout we collect your name, email, phone number, delivery address and city, along with the items you order and
              any delivery notes or gift message you choose to include. We use these details to process and deliver your order,
              provide order updates and respond to questions. We share the details needed to deliver your parcel with the delivery provider.
            </p>
            <p className="mt-3">
              When receipt emails are enabled, we share your email address and receipt details with our email delivery provider
              so it can send your order receipt.
            </p>
            <p className="mt-3">
              Your tracking code gives access to the receipt and order status. Keep it private.
            </p>
          </section>

          <section aria-labelledby="browser-storage">
            <h2 id="browser-storage" className="t-h2 text-ink">Shopping bag and site usage</h2>
            <p className="mt-3">
              Your shopping bag is saved in your browser. The store uses a randomly generated visit ID in browser session storage
              to count page views, shop activity and where visits come from. These events record the visit ID, type of activity,
              page category, traffic source and an optional campaign tag.
            </p>
            <p className="mt-3">You can clear your bag data in your browser settings. Store analytics respect your browser&rsquo;s Do Not Track setting.</p>
          </section>

          <section aria-labelledby="privacy-questions">
            <h2 id="privacy-questions" className="t-h2 text-ink">Questions about your information</h2>
            <p className="mt-3">
              If you contact us, we use what you share to respond. Your email or WhatsApp provider also handles any messages you send through it.
              For questions about your information or to request a correction, <Link href="/contact" className="text-velvet underline underline-offset-4">contact support</Link>.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
