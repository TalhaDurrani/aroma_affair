#!/usr/bin/env node
/**
 * Create the store's admin account (or reset its password).
 *
 *   npm run admin:create -- <email> [username]
 *
 * Creates a Supabase Auth user with a new random password, marks the email
 * as confirmed and adds the user to `admins`. If the email already exists,
 * its password is replaced with a new one and it is made an admin.
 * Prints the email, password and the secret sign-in address once.
 *
 * Needs in .env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * ADMIN_LOGIN_PATH. The service-role key bypasses all security: keep it
 * out of git and out of the browser.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const loginPath = process.env.ADMIN_LOGIN_PATH;
const [email, usernameArg] = process.argv.slice(2);

if (!url || !serviceKey) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.');
  process.exit(1);
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- <email> [username]');
  process.exit(1);
}

// 20 characters from letters, digits and symbols, no look-alikes.
const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%^*-_=+';
const password = Array.from(randomBytes(20), (b) => chars[b % chars.length]).join('');
const username = usernameArg || email.split('@')[0];

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(target) {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target.toLowerCase());
    if (hit || data.users.length < 200) return hit ?? null;
  }
}

try {
  let user = await findUserByEmail(email);
  if (user) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
    });
    if (error) throw error;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
  }

  const { error: adminError } = await supabase
    .from('admins')
    .upsert({ id: user.id, username }, { onConflict: 'id' });
  if (adminError) throw adminError;

  console.log('\nAdmin account ready. Save these now; the password is not stored anywhere else.\n');
  console.log(`  Sign-in page: <your site>${loginPath ?? '  (ADMIN_LOGIN_PATH is not set!)'}`);
  console.log(`  Email:        ${email}`);
  console.log(`  Password:     ${password}\n`);
} catch (err) {
  console.error('Failed:', err.message ?? err);
  process.exit(1);
}
