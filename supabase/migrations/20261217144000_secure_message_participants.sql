begin;

-- Ensure row-level security remains enabled.

alter table public.messages enable row level security;
alter table public.clients enable row level security;


-- 1. Protect client ownership records.
-- Existing server-side admin actions retain access.

revoke insert, update, delete, truncate
on public.clients
from public, anon, authenticated;

drop policy if exists
  "Clients can update own client row"
on public.clients;

drop policy if exists
  "Coaches can insert clients"
on public.clients;

drop policy if exists
  "Coaches can update all clients"
on public.clients;


-- 2. Verify genuine conversation membership.

create or replace function public.is_message_participant(
  p_client_user_id uuid,
  p_sender_id uuid,
  p_recipient_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and p_sender_id <> p_recipient_id
    and (
      (select auth.uid()) = p_sender_id
      or
      (select auth.uid()) = p_recipient_id
    )
    and exists (
      select 1
      from public.clients c
      join public.profiles p
        on p.id = c.coach_id
      where c.user_id = p_client_user_id
        and p.role = 'coach'
        and (
          (
            c.user_id = p_sender_id
            and c.coach_id = p_recipient_id
          )
          or
          (
            c.coach_id = p_sender_id
            and c.user_id = p_recipient_id
          )
        )
    );
$$;

revoke all on function
  public.is_message_participant(uuid, uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.is_message_participant(uuid, uuid, uuid)
to authenticated;


-- 3. Remove historical messaging policies.

drop policy if exists
  "Coaches can update all messages"
on public.messages;

drop policy if exists
  "Coaches can view all messages"
on public.messages;

drop policy if exists
  "Users can mark their messages read"
on public.messages;

drop policy if exists
  "Users can send messages"
on public.messages;

drop policy if exists
  "Users can update own messages"
on public.messages;

drop policy if exists
  "Users can view own messages"
on public.messages;

drop policy if exists
  "Users can view their own messages"
on public.messages;


-- 4. Restrict table-level permissions.

revoke all on public.messages
from public, anon, authenticated;

grant select on public.messages
to authenticated;

grant insert (
  sender_id,
  recipient_id,
  client_user_id,
  body,
  read_by_client,
  read_by_coach,
  attachment_path,
  attachment_type,
  attachment_name
)
on public.messages
to authenticated;

grant update (
  read_by_client,
  read_by_coach
)
on public.messages
to authenticated;


-- 5. Authorised conversation visibility.

create policy "Participants can read messages"
on public.messages
for select
to authenticated
using (
  public.is_message_participant(
    client_user_id,
    sender_id,
    recipient_id
  )
);


-- 6. Authorised message creation.

create policy "Participants can send messages"
on public.messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and public.is_message_participant(
    client_user_id,
    sender_id,
    recipient_id
  )
  and (
    (
      sender_id = client_user_id
      and read_by_client is true
      and read_by_coach is false
    )
    or
    (
      recipient_id = client_user_id
      and read_by_coach is true
      and read_by_client is false
    )
  )
  and (
    nullif(btrim(body), '') is not null
    or attachment_path is not null
  )
  and (
    (
      attachment_path is null
      and attachment_type is null
      and attachment_name is null
    )
    or
    (
      attachment_path is not null
      and attachment_type is not null
      and attachment_type in ('image', 'video', 'file')
      and attachment_name is not null
      and split_part(attachment_path, '/', 1)
        = client_user_id::text
      and split_part(attachment_path, '/', 2)
        = sender_id::text
      and array_length(
        string_to_array(attachment_path, '/'), 1
      ) = 3
      and split_part(attachment_path, '/', 3) <> ''
      and split_part(attachment_path, '/', 3)
        not in ('.', '..')
    )
  )
);


-- 7. Only recipients can update read receipts.

create policy "Recipients can update read receipts"
on public.messages
for update
to authenticated
using (
  recipient_id = (select auth.uid())
  and public.is_message_participant(
    client_user_id,
    sender_id,
    recipient_id
  )
)
with check (
  recipient_id = (select auth.uid())
  and public.is_message_participant(
    client_user_id,
    sender_id,
    recipient_id
  )
);


-- 8. Prevent manipulation of the other party's
-- read receipt or resetting a message to unread.

create or replace function
  public.protect_message_read_receipts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

  if current_user = 'authenticated' then

    if old.recipient_id is distinct from
      (select auth.uid()) then
      raise exception 'Only the recipient can mark a message read'
        using errcode = '42501';
    end if;

    if old.recipient_id = old.client_user_id then

      if new.read_by_coach is distinct from
        old.read_by_coach
        or new.read_by_client is distinct from true then

        raise exception 'Invalid client read receipt update'
          using errcode = '42501';

      end if;

    else

      if new.read_by_client is distinct from
        old.read_by_client
        or new.read_by_coach is distinct from true then

        raise exception 'Invalid coach read receipt update'
          using errcode = '42501';

      end if;

    end if;

  end if;

  return new;

end;
$$;

drop trigger if exists
  protect_message_read_receipts
on public.messages;

create trigger protect_message_read_receipts
before update on public.messages
for each row
execute function public.protect_message_read_receipts();

commit;