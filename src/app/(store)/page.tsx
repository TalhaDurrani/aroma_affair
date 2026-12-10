import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { createClient } from '@/lib/supabase/server';
import { getActiveProducts } from '@/lib/supabase/queries/products';
import { BRAND_IMAGES } from '@/lib/brand-images';
import { FAMILIES, FAMILY_LABEL } from '@/lib/families';
import { publicPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = publicPageMetadata({
  path: '/',
  title: 'Shop Perfume Online in Pakistan',
  description: 'Shop Aroma Affaire perfumes online in Pakistan. Explore fragrances for women, men and unisex wear, and compare scent notes and bottle sizes.',
});

const UNFOLD = [
  {
    when: 'At first spray',
    name: 'Top notes',
    notes: 'Bergamot · Pink pepper · Green leaves',
    body: 'The first notes you smell. Citrus, herbs and light spices often give a fragrance its opening lift.',
  },
  {
    when: 'As the scent settles',
    name: 'Heart notes',
    notes: 'Taif rose · Jasmine · Saffron',
    body: 'The middle notes emerge as the opening fades. This is where florals and spices can give the perfume its character.',
  },
  {
    when: 'As it dries down',
    name: 'Base notes',
    notes: 'Oud · Amber · Sandalwood · Musk',
    body: 'The notes that linger. Woods, amber and musk can leave a warmer impression as the scent wears on.',
  },
];

export default async function HomePage() {
  const supabase = await createClient();
  const products = await getActiveProducts(supabase, { limit: 9 }).catch((error) => {
    console.error('Could not load featured fragrances:', error);
    return null;
  });
  const featured = products?.slice(0, 8) ?? [];

  return (
    <div className="flex flex-col">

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
                className="object-cover object-[35%_30%] md:object-center"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 md:from-black/30" />

            <div className="absolute inset-x-3 bottom-3 md:inset-x-auto md:left-8 md:bottom-8 md:w-[560px] glass rounded-[28px] p-6 md:p-9 text-white rise rise-2">
              <h1 className="t-display">
                Shop <span className="t-script text-[1.12em] text-rose">perfume</span> in Pakistan
              </h1>
              <p className="mt-5 text-white/80 text-[1.05rem] leading-relaxed max-w-md">
                Explore women&rsquo;s, men&rsquo;s and unisex fragrances. Find the notes you love, from fresh florals to warm oud and amber.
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

          </div>
        </section>

        {/* The collection */}
        <section className="mx-auto max-w-[1320px] pt-20 md:pt-28">
          <div data-reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="t-h1">
                The <span className="t-script text-velvet text-[1.1em]">perfume</span> collection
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
                  <ProductCard key={p.id} product={p} priority={i < 2} />
                ))}
              </div>
              {products && products.length > featured.length && (
                <div className="mt-10 flex justify-center">
                  <Link href="/shop" className="btn-outline">
                    See all fragrances <ArrowRight className="w-4 h-4" />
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
                <p className="t-h2">{products ? 'The collection is being prepared.' : 'We couldn’t load the collection.'}</p>
                <p className="text-ink-soft leading-relaxed max-w-md">
                  {products ? 'Check back for fragrances from Aroma Affaire.' : 'Try opening the shop again in a moment.'}
                </p>
                {!products && <Link href="/shop" prefetch={false} className="btn-outline btn-sm">Open the shop</Link>}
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
        <section id="unfold" className="mx-auto max-w-[1320px] py-20 md:py-28 scroll-mt-28">
          <div data-reveal className="velvet-bg rounded-[32px] md:rounded-[40px] text-white px-5 py-12 md:p-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end mb-10 md:mb-14">
              <div className="lg:col-span-7">
                <h2 className="t-h1">
                  How a fragrance <span className="t-script text-rose text-[1.1em]">unfolds</span>
                </h2>
              </div>
              <p className="lg:col-span-5 text-white/70 leading-relaxed text-[1.05rem]">
                Fragrance notes come through at different stages. Try a perfume on your skin and see how it changes as it settles.
              </p>
            </div>

            <ul data-stagger className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
              {UNFOLD.map((s) => (
                <li key={s.name} data-reveal className="glass rounded-[24px] p-6 md:p-7 flex flex-col">
                  <h3 className="t-h2">{s.name}</h3>
                  <p className="mt-1 text-sm text-white/75">{s.when}</p>
                  <p className="mt-2 text-rose text-sm font-medium">{s.notes}</p>
                  <p className="mt-4 text-white/70 leading-relaxed">{s.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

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
