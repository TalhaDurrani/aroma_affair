#!/usr/bin/env node
/**
 * Grant admin privileges to an existing Supabase Auth user.
 *
 * Usage:
 *   node scripts/add-admin.mjs <auth-user-id> [username]
 *
 * Examples:
 *   node scripts/add-admin.mjs f7d33e00-b7af-481c-b062-dac883a46a98 talha
 *   node scripts/add-admin.mjs f7d33e00-b7af-481c-b062-dac883a46a98
 *      (username defaults to the user's email local-part)
 *
 * Requires in .env (or .env.local):
 *   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...   <-- DO NOT COMMIT
 *
 * The service role key bypasses RLS, so this script can write to the
 * `admins` table directly. Keep that key out of the repo.
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL in .env(.local).');
  process.exit(1);
}
if (!SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_SERVICE_ROLE_KEY in .env(.local).\n' +
      'Find it in Supabase Dashboard → Project Settings → API → service_role (secret).'
  );
  process.exit(1);
}

const [userIdArg, usernameArg] = process.argv.slice(2);

if (!userIdArg) {
  console.error('Usage: node scripts/add-admin.mjs <auth-user-id> [username]');
  process.exit(1);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!UUID_RE.test(userIdArg)) {
  console.error(`"${userIdArg}" is not a valid UUID.`);
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: userData, error: userError } = await supabase.auth.admin.getUserById(userIdArg);
if (userError || !userData?.user) {
  console.error(`No auth user with id ${userIdArg}.`);
  if (userError) console.error(userError.message);
  process.exit(1);
}

const user = userData.user;
const username = usernameArg || user.email?.split('@')[0] || 'admin';

const { error: upsertError } = await supabase
  .from('admins')
  .upsert({ id: user.id, username }, { onConflict: 'id' });

if (upsertError) {
  console.error('Failed to grant admin:');
  console.error(upsertError.message);
  process.exit(1);
}

console.log(`\u2713 Granted admin to ${user.email}`);
console.log(`  id:       ${user.id}`);
console.log(`  username: ${username}`);
