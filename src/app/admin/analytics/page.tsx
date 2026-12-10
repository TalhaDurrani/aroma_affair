import { AdminHeader } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';
import { isTrafficSource, type AnalyticsSummary, type TrafficSource } from '@/lib/store-analytics';

export const dynamic = 'force-dynamic';

const SOURCE_LABEL: Record<TrafficSource, string> = {
  direct: 'Direct or unknown', google: 'Google', tiktok: 'TikTok', referral: 'Other website',
};

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('admin_store_analytics');
  const summary = data as AnalyticsSummary | null;

  return (
    <>
      <AdminHeader title="Store analytics" description="Traffic and shopping activity over the last 30 days." />
      {summary ? <AnalyticsReport summary={summary} /> : (
        <p role="status" className="mb-5 rounded-2xl bg-blush p-4 text-velvet">
          Analytics data is unavailable. If this is a new setup, apply the store analytics migration in Supabase.
        </p>
      )}
    </>
  );
}

function AnalyticsReport({ summary }: { summary: AnalyticsSummary }) {
  const metrics = [
    ['Visits', summary.visits], ['Page views', summary.pageViews], ['Shop link clicks', summary.shopClicks],
    ['Product link clicks', summary.productClicks], ['Adds to bag', summary.addsToBag],
    ['Checkout visits', summary.checkoutVisits], ['Orders placed', summary.orders],
  ] as const;

  return (
    <section className="card-soft p-5 md:p-7">
      <h2 className="t-h2">Shopping activity</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4 xl:grid-cols-7">
        {metrics.map(([label, value]) => (
          <div key={label} className="border-t border-ink/10 pt-3">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString('en-PK')}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-ink-soft">Visits count browser sessions. Orders placed comes from the order records.</p>
      <h3 className="mt-7 text-lg font-semibold">Traffic sources</h3>
      {summary.sources.length ? (
        <table className="mt-2 w-full table-fixed text-left text-sm">
          <thead>
            <tr className="text-ink-soft"><th className="w-2/5 py-2 font-medium">Source</th><th className="py-2 font-medium">Campaign</th><th className="w-16 py-2 text-right font-medium">Visits</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {summary.sources.map(({ source, campaign, visits }) => (
              <tr key={`${source}:${campaign}`}>
                <th scope="row" className="py-2.5 pr-2 font-medium">{isTrafficSource(source) ? SOURCE_LABEL[source] : SOURCE_LABEL.referral}</th>
                <td className="break-all py-2.5 pr-2">{isTrafficSource(source) && campaign ? campaign : '—'}</td>
                <td className="py-2.5 text-right font-semibold tabular-nums">{visits.toLocaleString('en-PK')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="mt-2 text-sm text-ink-soft">No visits recorded yet.</p>}
    </section>
  );
}
