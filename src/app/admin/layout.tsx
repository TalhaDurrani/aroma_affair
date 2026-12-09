import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AdminShell } from '@/components/admin/AdminShell';

// Read the session on every request; never serve a cached admin page.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Server-side gate for every /admin page. The middleware checks too, but
 * this layout does not depend on it: a request that slips past the
 * middleware still gets "page not found" here, never a hint that an admin
 * area exists. Admin data is also protected by requireAdmin() in each API
 * route and by RLS in the database.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data: admin } = await supabase
    .from('admins')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (!admin) {
    notFound();
  }

  return <AdminShell>{children}</AdminShell>;
}
