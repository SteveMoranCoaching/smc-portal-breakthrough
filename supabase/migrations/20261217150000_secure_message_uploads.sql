begin;

-- Verify that an authenticated user is uploading
-- into their own folder within a valid conversation.

create or replace function
  public.can_upload_message_attachment(
    p_object_name text
  )
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null

    and array_length(
      string_to_array(p_object_name, '/'), 1
    ) = 3

    and split_part(p_object_name, '/', 2)
      = (select auth.uid())::text

    and split_part(p_object_name, '/', 3)
      ~ '^[a-zA-Z0-9._-]+$'

    and split_part(p_object_name, '/', 3)
      not in ('.', '..')

    and exists (
      select 1
      from public.clients c
      join public.profiles p
        on p.id = c.coach_id

      where c.user_id::text =
        split_part(p_object_name, '/', 1)

        and p.role = 'coach'
        and c.user_id <> c.coach_id

        and (
          c.user_id = (select auth.uid())
          or
          c.coach_id = (select auth.uid())
        )
    );
$$;

revoke all on function
  public.can_upload_message_attachment(text)
from public, anon, authenticated;

grant execute on function
  public.can_upload_message_attachment(text)
to authenticated;


-- Permit authorised uploads only.

drop policy if exists
  "Participants can upload message attachments"
on storage.objects;

create policy "Participants can upload message attachments"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'message-attachments'
  and public.can_upload_message_attachment(name)
);

commit;