import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/auth';

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const { data, error } = await guard.supabase.rpc('admin_cod_export');

  if (error || typeof data !== 'string') {
    console.error('Cash export failed:', error);
    return NextResponse.json({ error: 'Could not export cash records.' }, { status: 500 });
  }
  return new Response(data, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="cod-reconciliation.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}
