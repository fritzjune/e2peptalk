-- Supabase Storage buckets and policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 4194304, array['image/jpeg','image/png','image/webp']),
  ('documents', 'documents', false, 4194304, array['application/pdf'])
on conflict (id) do nothing;

create policy admin_media on storage.objects for all
  using (bucket_id in ('media','documents') and public.is_admin())
  with check (bucket_id in ('media','documents') and public.is_admin());
