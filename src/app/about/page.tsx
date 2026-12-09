import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowUpRight, Droplets, Hourglass, HandHeart } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { BRAND_IMAGES } from '@/lib/brand-images';

export const metadata: Metadata = { title: 'Our story' };

/*
 * Copy here is deliberately plain and checkable. Replace it with the
 * house's own story; don't add dates, awards or press you can't show.
 */
const BELIEFS = [
  {
    icon: Droplets,
    title: 'Fewer, better bottles',
    body: 'We make a short collection and keep it small, so each fragrance gets the attention it needs.',
  },
  {
    icon: Hourglass,
    title: 'Time to settle',
    body: 'A blend changes in its first weeks. We let it rest before it is bottled, so what you smell is finished.',
  },
  {
    icon: HandHeart,
    title: 'Looked after by people',
    body: 'Every order is confirmed by a phone call and packed by hand. Gift wrapping comes with a written note.',
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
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
              <p className="t-label text-white/70">Our story</p>
              <h1 className="t-display mt-4">
                Scent, made <span className="t-script text-rose text-[1.12em]">slowly.</span>
              </h1>
              <p className="mt-5 text-white/80 leading-relaxed text-[1.05rem]">
                Aroma Affaire began with a simple wish: perfume that feels personal, made in small runs and delivered to your door with care.
              </p>
            </div>
          </section>

          {/* Beliefs */}
          <section className="py-20 md:py-28">
            <div data-reveal className="max-w-2xl">
              <p className="t-label text-velvet">What we believe</p>
              <h2 className="t-h1 mt-3">
                A fragrance should feel like it was <span className="t-script text-velvet text-[1.1em]">made for you</span>
              </h2>
            </div>
            <div data-stagger className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-5">
              {BELIEFS.map(({ icon: Icon, title, body }) => (
                <div key={title} data-reveal className="card-soft lift p-7">
                  <span className="w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="font-semibold text-xl mt-6">{title}</h3>
                  <p className="mt-2 text-ink-soft leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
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
                <p className="t-label text-rose">The materials</p>
                <h2 className="t-h1 mt-3">From the spice market to the skin</h2>
                <p className="mt-5 text-white/75 leading-relaxed text-[1.05rem]">
                  Oud and amber for depth, rose and jasmine for the heart, saffron and cardamom for warmth. We build each fragrance around a few materials we love and let them speak clearly.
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
                <h2 className="t-h1">Find your signature</h2>
                <p className="mt-3 text-white/80">Explore the collection, one family at a time.</p>
                <span className="btn-white mt-7 self-start">
                  Shop now <ArrowUpRight className="w-4 h-4 transition-transform group-hover:rotate-45" />
                </span>
              </div>
            </Link>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
