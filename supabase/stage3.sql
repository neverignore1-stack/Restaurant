insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('media','media',true,2097152,'{image/jpeg,image/png,image/webp}');
create function can_media(path text) returns boolean language sql stable security definer set search_path=public as
$$ select is_super_admin() or exists(select 1 from members m where m.user_id=auth.uid() and m.role='owner'
   and m.restaurant_id::text=split_part(path,'/',1) and is_live(m.restaurant_id)) $$;
create policy media_all on storage.objects for all to authenticated
using(bucket_id='media' and can_media(name)) with check(bucket_id='media' and can_media(name));
