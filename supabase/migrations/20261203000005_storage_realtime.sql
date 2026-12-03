-- =====================================================================
-- 0005 STORAGE BUCKETS + POLICIES, REALTIME PUBLICATION
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images',    'product-images',    true,  5242880, array['image/jpeg','image/png','image/webp']),
  ('restaurant-assets', 'restaurant-assets', true,  5242880, array['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('payment-proofs',    'payment-proofs',    false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- PRODUCT IMAGES: public read (bucket is public), staff/admin upload, admin update/delete
create policy "product-images: staff upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.is_staff_or_admin()));
create policy "product-images: admin update"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()))
  with check (bucket_id = 'product-images' and (select private.is_admin()));
create policy "product-images: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()));

-- RESTAURANT ASSETS: public read, admin manage
create policy "restaurant-assets: admin insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'restaurant-assets' and (select private.is_admin()));
create policy "restaurant-assets: admin update"
  on storage.objects for update to authenticated
  using (bucket_id = 'restaurant-assets' and (select private.is_admin()))
  with check (bucket_id = 'restaurant-assets' and (select private.is_admin()));
create policy "restaurant-assets: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'restaurant-assets' and (select private.is_admin()));

-- PAYMENT PROOFS: private. Path convention: <user_id>/<order_id>/<file>
create policy "payment-proofs: owner upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.orders o
       where o.id::text = (storage.foldername(name))[2]
         and o.user_id = (select auth.uid())
    )
  );
create policy "payment-proofs: owner or staff read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text
         or (select private.is_staff_or_admin()))
  );
create policy "payment-proofs: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and (select private.is_admin()));

-- REALTIME: postgres_changes respects RLS, so customers only receive their own rows.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.orders, public.payments, public.reservations, public.notifications;
  end if;
end $$;
