begin;

create or replace function public.is_coaching_athlete()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.clients c
      join public.profiles p
        on p.id = c.coach_id
      where c.user_id = auth.uid()
        and p.role = 'coach'
    );
$$;

create or replace function public.is_coaching_coach()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'coach'
    );
$$;

create or replace function public.has_coaching_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_coaching_athlete()
    or public.is_coaching_coach();
$$;

revoke all on function public.is_coaching_athlete()
from public, anon, authenticated;

revoke all on function public.is_coaching_coach()
from public, anon, authenticated;

revoke all on function public.has_coaching_access()
from public, anon, authenticated;

grant execute on function public.is_coaching_athlete()
to authenticated;

grant execute on function public.is_coaching_coach()
to authenticated;

grant execute on function public.has_coaching_access()
to authenticated;

commit;