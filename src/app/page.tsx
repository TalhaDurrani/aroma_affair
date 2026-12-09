import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Banknote, PhoneCall, PackageSearch, Sparkles } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { createClient } from '@/lib/supabase/server';
import { getActiveProducts } from '@/lib/supabase/queries/products';
import { BRAND_IMAGES } from '@/lib/brand-images';
import { FAMILIES, FAMILY_LABEL } from '@/lib/families';

export const dynamic = 'force-dynamic';

const UNFOLD = [
  {
    when: '0 – 15 min',
    name: 'The opening',
    notes: 'Bergamot · Pink pepper · Green leaves',
    body: 'The brightest notes, and the first to leave. The introduction, not the conversation.',
  },
  {
    when: '15 min – 3 h',
    name: 'The heart',
    notes: 'Taif rose · Jasmine · Saffron',
    body: 'The character of the scent settles in. This is what people remember you by.',
  },
  {
    when: '3 h – the next morning',
    name: 'The base',
    notes: 'Oud · Amber · Sandalwood · Musk',
    body: 'Heavy, warm notes that stay close to the skin and linger on a scarf overnight.',
  },
];

const SERVICE = [
  { icon: Sparkles, title: 'No account needed', body: 'Order with your name, phone and address. Nothing to sign up for.' },
  { icon: PhoneCall, title: 'A call before we ship', body: 'We phone to confirm every order, so nothing leaves that you didn’t mean to buy.' },
  { icon: Banknote, title: 'Pay at your door', body: 'Cash on delivery anywhere in Pakistan. Gift wrapping with a note on request.' },
  { icon: PackageSearch, title: 'Track with your code', body: 'Your tracking code appears at checkout. Paste it on Track Order any time.' },
];

export default async function HomePage() {
  const supabase = await createClient();
  const products = await getActiveProducts(supabase).catch(() => []);
  const featured = products.slice(0, 8);

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />

      <main className="px-3 md:px-6">
        {/* Hero: the photograph with a frosted panel over it */}
        <section className="mx-auto max-w-[1320px] mt-3 md:mt-5">
          <div className="relative rounded-[32px] md:rounded-[40px] overflow-hidden min-h-[640px] h-[calc(100svh-7rem)] max-h-[820px] bg-[linear-gradient(to_bottom,#2b0102_0%,#3c0a0b_50%,#582a2a_86%,#6e2e2e_100%)]">
            {/* Square photo: fills phones; sits on the right on wider screens and fades into the ground. */}
            <div className="absolute inset-0 md:left-auto md:w-[68%] md:[mask-image:linear-gradient(to_right,transparent,black_42%)]">
              <Image
                src={BRAND_IMAGES.velvetBottle}
                alt="A red glass perfume bottle glowing on a deep red ground"
                fill
                priority
                sizes="(min-width: 768px) 70vw, 100vw"
                className="object-cover object-[35%_30%] md:object-center drift"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 md:from-black/30" />

            <div className="absolute top-5 left-5 md:top-8 md:left-8 glass rounded-full h-10 px-4 flex items-center gap-2 text-white text-sm rise">
              <span className="w-2 h-2 rounded-full bg-rose" />
              Small-batch eaux de parfum
            </div>

            <div className="absolute inset-x-3 bottom-3 md:inset-x-auto md:left-8 md:bottom-8 md:w-[560px] glass rounded-[28px] p-6 md:p-9 text-white rise rise-2">
              <h1 className="t-display">
                Wear the <span className="t-script text-[1.12em] text-rose">memory</span> of a place.
              </h1>
              <p className="mt-5 text-white/80 text-[1.05rem] leading-relaxed max-w-md">
                Oud, rose, saffron and soft woods, bottled in small runs and delivered to your door anywhere in Pakistan.
              </p>
              <div className="mt-7 flex items-center gap-3">
                <Link href="/shop" className="btn-white flex-1 sm:flex-none">
                  Shop the collection
                </Link>
                <a href="#unfold" aria-label="How a fragrance unfolds" className="icon-btn glass text-white w-14 h-14 hover:bg-white/25">
                  <ArrowRight className="w-5 h-5 rotate-90" />
                </a>
              </div>
            </div>

            <ul className="hidden lg:flex absolute right-8 bottom-8 flex-col gap-2.5 rise rise-3">
              {['Cash on delivery', 'No account needed', 'Track with your code'].map((t) => (
                <li key={t} className="glass rounded-full h-11 pl-2 pr-5 flex items-center gap-3 text-white text-sm">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs">✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The collection */}
        <section className="mx-auto max-w-[1320px] pt-20 md:pt-28">
          <div data-reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="t-label text-velvet">The collection</p>
              <h2 className="t-h1 mt-3">
                Find your <span className="t-script text-velvet text-[1.1em]">signature</span>
              </h2>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 md:mx-0 md:px-0">
              <Link href="/shop" className="chip chip-active">All</Link>
              {FAMILIES.map((f) => (
                <Link key={f} href={`/shop?family=${f}`} className="chip">{FAMILY_LABEL[f]}</Link>
              ))}
            </div>
          </div>

          {featured.length > 0 ? (
            <>
              <div data-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
                {featured.map((p, i) => (
                  <ProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
              {products.length > featured.length && (
                <div className="mt-10 flex justify-center">
                  <Link href="/shop" className="btn-outline">
                    See all {products.length} fragrances <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </>
          ) : (
            <div data-reveal className="card-soft p-3 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
              <div className="relative aspect-[4/3] md:aspect-[5/4] rounded-[22px] overflow-hidden bg-sand">
                <Image
                  src={BRAND_IMAGES.apothecary}
                  alt="Glass jars of dried herbs and spices on a workbench"
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="p-6 md:p-12 space-y-4">
                <span className="inline-flex h-8 px-3 rounded-full bg-blush text-velvet text-sm font-medium items-center">Coming soon</span>
                <p className="t-h2">The first editions are still resting.</p>
                <p className="text-ink-soft leading-relaxed max-w-md">
                  A new perfume needs weeks to settle before it is bottled. Our opening collection will appear here soon.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Families as photo tiles */}
        <section className="mx-auto max-w-[1320px] pt-20 md:pt-28">
          <div data-stagger className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
            <FamilyTile family="Women" image={BRAND_IMAGES.paleStones} className="md:row-span-2 aspect-[4/5] md:aspect-auto md:min-h-[640px]" line="Petals, skin and light" />
            <FamilyTile family="Men" image={BRAND_IMAGES.stoneStill} className="aspect-[16/10]" line="Woods, leather and smoke" />
            <FamilyTile family="Unisex" image={BRAND_IMAGES.clearSoft} className="aspect-[16/10]" line="Amber, saffron and salt" />
          </div>
        </section>

        {/* How a fragrance unfolds */}
        <section id="unfold" className="mx-auto max-w-[1320px] pt-20 md:pt-28 scroll-mt-28">
          <div data-reveal className="velvet-bg rounded-[32px] md:rounded-[40px] text-white px-5 py-12 md:p-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end mb-10 md:mb-14">
              <div className="lg:col-span-7">
                <p className="t-label text-rose">A short lesson</p>
                <h2 className="t-h1 mt-3">
                  How a fragrance <span className="t-script text-rose text-[1.1em]">unfolds</span>
                </h2>
              </div>
              <p className="lg:col-span-5 text-white/70 leading-relaxed text-[1.05rem]">
                A perfume is not one smell but three, arriving in turn. Wear it for a whole day before you decide.
              </p>
            </div>

            <ol data-stagger className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
              {UNFOLD.map((s, i) => (
                <li key={s.name} data-reveal className="glass rounded-[24px] p-6 md:p-7 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-full bg-white text-velvet font-semibold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="h-8 px-3 rounded-full bg-white/10 text-white/80 text-xs flex items-center">{s.when}</span>
                  </div>
                  <h3 className="t-h2 mt-8">{s.name}</h3>
                  <p className="mt-2 text-rose text-sm font-medium">{s.notes}</p>
                  <p className="mt-4 text-white/70 leading-relaxed">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Service */}
        <section className="mx-auto max-w-[1320px] py-20 md:py-28">
          <div data-reveal className="text-center max-w-xl mx-auto mb-10 md:mb-14">
            <p className="t-label text-velvet">Ordering</p>
            <h2 className="t-h1 mt-3">Simple, from bag to door</h2>
          </div>
          <div data-stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
            {SERVICE.map(({ icon: Icon, title, body }) => (
              <div key={title} data-reveal className="card-soft lift p-6 md:p-7">
                <span className="w-12 h-12 rounded-full bg-blush text-velvet flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="font-semibold text-lg mt-6">{title}</h3>
                <p className="mt-2 text-ink-soft leading-relaxed text-[0.95rem]">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function FamilyTile({
  family,
  image,
  line,
  className,
}: {
  family: 'Women' | 'Men' | 'Unisex';
  image: string;
  line: string;
  className?: string;
}) {
  return (
    <Link
      href={`/shop?family=${family}`}
      data-reveal
      className={`group relative block rounded-[28px] md:rounded-[32px] overflow-hidden bg-sand ${className ?? ''}`}
    >
      <Image src={image} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover img-zoom" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      <div className="absolute inset-x-3 bottom-3 md:inset-x-5 md:bottom-5 glass rounded-[22px] p-4 md:p-5 flex items-center justify-between text-white">
        <div>
          <p className="text-white/70 text-sm">{line}</p>
          <p className="t-h2 mt-0.5">{FAMILY_LABEL[family]}</p>
        </div>
        <span className="icon-btn bg-white text-ink w-12 h-12 transition-transform duration-300 group-hover:rotate-45">
          <ArrowUpRight className="w-5 h-5" />
        </span>
      </div>
    </Link>
  );
}
