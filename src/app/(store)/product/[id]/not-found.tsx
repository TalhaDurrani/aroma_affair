import Link from 'next/link';

export default function ProductNotFound() {
  return (
    <main className="px-3 md:px-6 py-16">
      <div className="mx-auto max-w-xl card-soft text-center px-6 py-20">
        <h1 className="t-h2">This fragrance isn&rsquo;t available.</h1>
        <p className="mt-3 text-ink-soft">It may have been retired from the collection.</p>
        <Link href="/shop" className="btn-dark btn-sm mt-8">Browse the collection</Link>
      </div>
    </main>
  );
}
