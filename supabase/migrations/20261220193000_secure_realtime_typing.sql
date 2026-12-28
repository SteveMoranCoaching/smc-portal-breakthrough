begin;

create or replace function public.can_access_typing_channel(
  p_topic text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
  and exists (
    select 1
    from public.clients c
    join public.profiles p
      on p.id = c.coach_id
    where p.role = 'coach'
      and c.user_id <> c.coach_id
      and (
        c.user_id = auth.uid()
        or c.coach_id = auth.uid()
      )
      and p_topic = (
        'smc-typing-' ||
        c.user_id::text || '-' ||
        least(c.user_id::text, c.coach_id::text) || '-' ||
        greatest(c.user_id::text, c.coach_id::text)
      )
  );
$$;

revoke all on function
public.can_access_typing_channel(text)
from public, anon, authenticated;

grant execute on function
public.can_access_typing_channel(text)
to authenticated;

create policy "Conversation participants receive typing"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and public.can_access_typing_channel(
    (select realtime.topic())
  )
);

create policy "Conversation participants broadcast typing"
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and public.can_access_typing_channel(
    (select realtime.topic())
  )
);

create policy "Restrict typing channel reads"
on realtime.messages
as restrictive
for select
to public
using (
  coalesce((select realtime.topic()), '')
    not like 'smc-typing-%'
  or (
    case when auth.uid() is not null
      then public.can_access_typing_channel(
        (select realtime.topic())
      )
      else false
    end
  )
);

create policy "Restrict typing channel writes"
on realtime.messages
as restrictive
for insert
to public
with check (
  coalesce((select realtime.topic()), '')
    not like 'smc-typing-%'
  or (
    case when auth.uid() is not null
      then public.can_access_typing_channel(
        (select realtime.topic())
      )
      else false
    end
  )
);

commit;