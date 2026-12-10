import Link from 'next/link';
import { ArrowUpRight, Mail, MessageCircle, Phone } from 'lucide-react';
import { publicPageMetadata } from '@/lib/seo';
import { readSupportChannels } from '@/lib/support';

export const metadata = publicPageMetadata({
  path: '/contact',
  title: 'Contact',
  description: 'Get help from Aroma Affaire with perfume orders, delivery, damaged items and returns.',
});

export default function ContactPage() {
  const { email, phone, whatsapp } = readSupportChannels();
  const channels = [
    { label: 'Email', icon: Mail, value: email, placeholder: 'support@example.invalid', href: email && `mailto:${email}` },
    { label: 'Phone', icon: Phone, value: phone, placeholder: '+92 3XX XXX XXXX', href: phone && `tel:${phone}` },
    { label: 'WhatsApp', icon: MessageCircle, value: whatsapp, placeholder: '+92 3XX XXX XXXX', href: whatsapp && `https://wa.me/${whatsapp.slice(1)}` },
  ];

  return (
    <main className="px-3 md:px-6">
      <div className="mx-auto max-w-4xl pt-10 md:pt-14 pb-20 md:pb-28">
        <header className="max-w-2xl">
          <h1 className="t-h1">Contact <span className="t-script text-velvet text-[1.1em]">Aroma Affaire</span></h1>
          <p className="mt-4 text-ink-soft leading-relaxed">
            Get help choosing a fragrance or ask us about an order, delivery or return. If you&rsquo;re contacting us about an order,
            have your tracking code ready.
          </p>
        </header>

        <ul className="card-soft px-5 md:px-8 mt-8 divide-y divide-ink/[0.08]">
          {channels.map(({ label, icon: Icon, value, placeholder, href }) => (
            <li key={label} className="flex items-start gap-4 py-5">
              <span className="w-10 h-10 rounded-full bg-blush text-velvet flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{label}</h2>
                {href ? (
                  <a href={href} referrerPolicy="no-referrer" className="inline-flex min-h-7 items-center gap-2 text-velvet underline underline-offset-4">
                    <span className="break-all">{value}</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="mt-1 text-sm text-ink-soft">
                    {placeholder} <span className="inline-block">· Example only</span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        {!channels.some(({ href }) => href) && (
          <p className="mt-4 text-ink-soft text-sm">Direct support channels are currently unavailable. You can still track an existing order.</p>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/track-order" className="btn-dark btn-sm">Track an order</Link>
          <Link href="/shipping-returns" className="btn-outline btn-sm">Delivery &amp; returns</Link>
        </div>
      </div>
    </main>
  );
}
