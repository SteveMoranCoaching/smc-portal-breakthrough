begin;

create table if not exists public.smc_coaches (
  user_id uuid primary key
    references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.smc_coaches
enable row level security;

revoke all on table public.smc_coaches
from public, anon, authenticated;

grant select, insert, update, delete
on table public.smc_coaches
to service_role;


-- Explicit permission to manage SMC resources.

create or replace function public.is_smc_coach()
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
      from public.smc_coaches sc
      join public.profiles p
        on p.id = sc.user_id
      where sc.user_id = auth.uid()
        and p.role = 'coach'
    );
$$;


-- Athletes assigned to an authorised SMC coach.

create or replace function public.is_smc_athlete()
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
      join public.smc_coaches sc
        on sc.user_id = c.coach_id
      join public.profiles p
        on p.id = sc.user_id
      where c.user_id = auth.uid()
        and p.role = 'coach'
    );
$$;


-- Access to shared SMC coaching resources.

create or replace function public.is_smc_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_smc_coach()
    or public.is_smc_athlete();
$$;


revoke all on function public.is_smc_coach()
from public, anon, authenticated;

revoke all on function public.is_smc_athlete()
from public, anon, authenticated;

revoke all on function public.is_smc_member()
from public, anon, authenticated;

grant execute on function public.is_smc_coach()
to authenticated;

grant execute on function public.is_smc_athlete()
to authenticated;

grant execute on function public.is_smc_member()
to authenticated;

commit;