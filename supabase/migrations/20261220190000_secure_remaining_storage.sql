begin;

-- All application media buckets must be private.

update storage.buckets
set public = false
where id in (
  'exercise-videos',
  'exercise-demo-videos',
  'smc-media',
  'message-attachments',
  'progress-photos'
);


-- EXERCISE VIDEOS
-- Validate that the first folder matches the storage owner.

create or replace function public.can_access_exercise_video(
  p_name text,
  p_owner_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then false

    when p_owner_id is null then false

    when split_part(p_name, '/', 1) <> p_owner_id
      then false

    when p_owner_id !~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then false

    else (
      (
        p_owner_id = auth.uid()::text
        and public.is_coaching_athlete()
      )
      or public.is_assigned_coach(p_owner_id::uuid)
    )
  end;
$$;

revoke all on function
public.can_access_exercise_video(text, text)
from public, anon, authenticated;

grant execute on function
public.can_access_exercise_video(text, text)
to authenticated;


create policy "Secure exercise video reads"
on storage.objects
for select to authenticated
using (
  bucket_id = 'exercise-videos'
  and public.can_access_exercise_video(name, owner_id)
);

create policy "Athletes upload own exercise videos"
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'exercise-videos'
  and public.is_coaching_athlete()
  and split_part(name, '/', 1) = auth.uid()::text
  and owner_id = auth.uid()::text
);

create policy "Athletes delete own exercise videos"
on storage.objects
for delete to authenticated
using (
  bucket_id = 'exercise-videos'
  and public.is_coaching_athlete()
  and split_part(name, '/', 1) = auth.uid()::text
  and owner_id = auth.uid()::text
);

create policy "Assigned coaches delete exercise videos"
on storage.objects
for delete to authenticated
using (
  bucket_id = 'exercise-videos'
  and public.is_coaching_coach()
  and public.can_access_exercise_video(name, owner_id)
);


-- EXERCISE DEMO LIBRARY

create policy "SMC members read exercise demo files"
on storage.objects
for select to authenticated
using (
  bucket_id = 'exercise-demo-videos'
  and public.is_smc_member()
);

create policy "SMC coaches upload exercise demo files"
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'exercise-demo-videos'
  and public.is_smc_coach()
  and split_part(name, '/', 1) in ('videos', 'thumbnails')
  and split_part(name, '/', 2) = auth.uid()::text
  and owner_id = auth.uid()::text
);

create policy "SMC coaches delete exercise demo files"
on storage.objects
for delete to authenticated
using (
  bucket_id = 'exercise-demo-videos'
  and public.is_smc_coach()
);


-- SMC MEDIA MANAGER
-- Guest uploads continue through server-generated signed tokens.
-- Direct authenticated access is restricted to SMC coaches.

create policy "SMC coaches read media manager files"
on storage.objects
for select to authenticated
using (
  bucket_id = 'smc-media'
  and public.is_smc_coach()
);

create policy "SMC coaches delete media manager files"
on storage.objects
for delete to authenticated
using (
  bucket_id = 'smc-media'
  and public.is_smc_coach()
);

commit;