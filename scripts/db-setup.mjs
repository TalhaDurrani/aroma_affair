#!/usr/bin/env node
/**
 * Apply every migration in supabase/migrations (oldest first), and with
 * --wipe delete all store data first.
 *
 *   npm run db:setup                  # apply migrations only
 *   npm run db:setup -- --wipe --yes  # delete all data, then apply migrations
 *
 * --wipe deletes every order, product, size, coupon, admin, wishlist and
 * review row and every Supabase Auth user. It cannot be undone. Store
 * settings go back to the defaults. Everything runs in one transaction:
 * if any step fails, nothing changes.
 *
 * Needs SUPABASE_DB_URL in .env: Supabase Dashboard > Connect > "Session
 * pooler" connection string, with your database password filled in.
 */
import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const args = new Set(process.argv.slice(2));
const wipe = args.has('--wipe');
const dbUrl = process.env.SUPABASE_DB_URL;

if (!dbUrl) {
  console.error('Set SUPABASE_DB_URL in .env first (Dashboard > Connect > Session pooler).');
  process.exit(1);
}
if (wipe && !args.has('--yes')) {
  console.error('--wipe deletes ALL store data and users permanently. Add --yes to confirm.');
  process.exit(1);
}

const dir = 'supabase/migrations';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const WIPE_SQL = `
do $$
declare t text;
begin
  foreach t in array array['order_items','orders','product_variants','products',
                           'coupons','wishlists','reviews','admins','store_settings']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('truncate table public.%I restart identity cascade', t);
      raise notice 'emptied %', t;
    end if;
  end loop;
end $$;
delete from auth.users;
`;

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
client.on('notice', (n) => console.log('  ', n.message));

try {
  await client.connect();
  await client.query('begin');
  if (wipe) {
    console.log('Deleting all data...');
    await client.query(WIPE_SQL);
  }
  for (const f of files) {
    console.log(`Applying ${f}...`);
    await client.query(readFileSync(join(dir, f), 'utf8'));
  }
  await client.query('commit');
  console.log('\nDone.');
  const { rows } = await client.query(`
    select (select count(*) from public.products) as products,
           (select count(*) from public.orders)   as orders,
           (select count(*) from public.admins)   as admins,
           (select count(*) from auth.users)      as users,
           (select row_to_json(s) from public.store_settings s limit 1) as settings`);
  console.log(rows[0]);
} catch (err) {
  await client.query('rollback').catch(() => {});
  console.error('\nFailed, nothing was changed:', err.message);
  if (err.where) console.error(err.where);
  process.exit(1);
} finally {
  await client.end();
}
