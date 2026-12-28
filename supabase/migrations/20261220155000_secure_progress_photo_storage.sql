begin;

-- Remove existing progress photo policies.

drop policy if exists
  "Clients can view own progress photos"
on storage.objects;

drop policy if exists
  "Clients can upload own progress photos"
on storage.objects;

drop policy if exists
  "Clients can update own progress photos"
on storage.objects;

drop policy if exists
  "Clients can delete own progress photos"
on storage.objects;

drop policy if exists
  "Coaches can view assigned client progress photo files"
on storage.objects;

-- Athletes can view their own photos.

create policy
  "Clients can view own progress photos"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);

-- Athletes can upload into their own folder.

create policy
  "Clients can upload own progress photos"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);

-- Preserve existing photo replacement functionality.

create policy
  "Clients can update own progress photos"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
)
with check (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);

-- Athletes can delete their own photos.

create policy
  "Clients can delete own progress photos"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and owner_id = auth.uid()::text
);

-- Assigned coaches can view athlete photos.
-- Validate the folder against the storage owner
-- before resolving the coach relationship.

create policy
  "Coaches can view assigned client progress photo files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'progress-photos'
  and case
    when owner_id = (storage.foldername(name))[1]
      and owner_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_assigned_coach(owner_id::uuid)
    else false
  end
);

commit;