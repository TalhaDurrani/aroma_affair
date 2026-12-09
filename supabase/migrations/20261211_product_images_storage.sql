-- =====================================================================
-- Aroma Affaire: storage for product photos uploaded from the admin.
--
-- Apply AFTER 20261210_settings_coupons_stock.sql, in the Supabase SQL
-- editor. It runs in one transaction and can be run again safely.
--
--   * Bucket "product-images" is public: shoppers load photos by their
--     public URL. Nobody can list the bucket's contents.
--   * Only admins (public.is_admin()) can upload, replace or delete.
--   * Files are limited to 8 MB and to JPEG, PNG, WebP and AVIF. The admin
--     screen resizes and compresses photos before upload, so real files
--     are usually well under 1 MB.
-- =====================================================================

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product images: admins read" on storage.objects;
drop policy if exists "product images: admins upload" on storage.objects;
drop policy if exists "product images: admins update" on storage.objects;
drop policy if exists "product images: admins delete" on storage.objects;

-- Public URLs work without a select policy; this one only lets admins
-- list and manage files through the API.
create policy "product images: admins read"
  on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

create policy "product images: admins upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "product images: admins update"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "product images: admins delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

commit;
