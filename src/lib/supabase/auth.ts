import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export type AdminGuardResult =
  | { ok: true; supabase: SupabaseClient; user: User; admin: { id: string; username: string } }
  | { ok: false; response: NextResponse };

/**
 * Ensures the incoming request is from an authenticated user whose id
 * exists in the public.admins table. Use at the top of any API route
 * that performs privileged actions.
 *
 *   const guard = await requireAdmin();
 *   if (!guard.ok) return guard.response;
 *   const { supabase, user, admin } = guard;
 */
export async function requireAdmin(): Promise<AdminGuardResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const { data: admin, error: adminError } = await supabase
    .from('admins')
    .select('id, username')
    .eq('id', user.id)
    .single();

  if (adminError || !admin) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    };
  }

  return { ok: true, supabase, user, admin };
}
