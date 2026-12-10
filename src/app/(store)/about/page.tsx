import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BRAND_IMAGES } from '@/lib/brand-images';
import { publicPageMetadata } from '@/lib/seo';

export const metadata = publicPageMetadata({
  path: '/about',
  title: 'About Our Perfume Collection',
  description: 'Meet Aroma Affaire, an online perfume shop in Pakistan, and learn how to choose a fragrance by its notes, concentration and size.',
});

export default function AboutPage() {
  return (
    <div className="flex flex-col">
      <main className="px-3 md:px-6">
        <div className="mx-auto max-w-[1320px]">
          {/* Opening */}
          <section className="mt-3 md:mt-5 relative rounded-[32px] md:rounded-[40px] overflow-hidden min-h-[560px] md:h-[72vh] md:max-h-[720px] bg-sand">
            <Image
              src={BRAND_IMAGES.heroShadow}
              alt="The shadow of a perfume bottle on a warm plaster wall"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[center_35%] drift"
            />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(51,16,26,0.92)_0%,rgba(51,16,26,0.55)_45%,rgba(51,16,26,0.1)_100%)]" />
            <div className="absolute inset-x-3 bottom-3 md:inset-x-auto md:left-8 md:bottom-8 md:w-[580px] glass rounded-[28px] p-6 md:p-9 text-white rise">
              <h1 className="t-display">
                About <span className="t-script text-rose text-[1.12em]">Aroma Affaire</span>
              </h1>
              <p className="mt-5 text-white/80 leading-relaxed text-[1.05rem]">
                Aroma Affaire is an online perfume shop in Pakistan. Explore fragrances for women, men and anyone looking for a unisex scent.
              </p>
            </div>
          </section>

          <section data-reveal className="py-20 md:py-28 max-w-2xl">
            <h2 className="t-h1">How to choose a <span className="t-script text-velvet text-[1.1em]">fragrance</span></h2>
            <p className="mt-5 text-ink-soft leading-relaxed text-[1.05rem]">
              Start with a note you like. Read the top, heart and base notes on each perfume page to see how the scent changes as
              it settles. Compare available bottle sizes and look for the concentration, such as eau de parfum, where listed.
            </p>
          </section>

          {/* Materials */}
          <section data-reveal className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 items-stretch">
            <div className="relative rounded-[28px] md:rounded-[32px] overflow-hidden min-h-[420px] bg-sand">
              <Image
                src={BRAND_IMAGES.apothecary}
                alt="Glass jars of dried herbs and spices on a workbench"
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <div className="velvet-bg rounded-[28px] md:rounded-[32px] text-white p-7 md:p-12 flex flex-col justify-between gap-10">
              <div>
                <h2 className="t-h1">From fresh florals to warm woods</h2>
                <p className="mt-5 text-white/75 leading-relaxed text-[1.05rem]">
                  Rose and jasmine give a perfume a floral heart. Oud and sandalwood bring depth, while saffron and cardamom add warmth.
                  Search the shop by note to find a scent you&rsquo;d like to try.
                </p>
              </div>
              <ul className="flex flex-wrap gap-2">
                {['Oud', 'Taif rose', 'Saffron', 'Jasmine', 'Amber', 'Sandalwood', 'Vetiver', 'Bergamot'].map((n) => (
                  <li key={n} className="glass rounded-full h-10 px-4 flex items-center text-sm">{n}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Close */}
          <section data-reveal className="py-20 md:py-28">
            <Link
              href="/shop"
              className="group relative block rounded-[28px] md:rounded-[32px] overflow-hidden min-h-[340px] bg-sand"
            >
              <Image src={BRAND_IMAGES.paleStones} alt="" fill sizes="100vw" className="object-cover object-[center_60%] img-zoom" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
              <div className="absolute inset-0 p-7 md:p-12 flex flex-col justify-end md:justify-center text-white max-w-lg">
                <h2 className="t-h1">Explore the perfume collection</h2>
                <span className="btn-white mt-7 self-start">
                  Shop now <ArrowUpRight className="w-4 h-4 transition-transform group-hover:rotate-45" />
                </span>
              </div>
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
