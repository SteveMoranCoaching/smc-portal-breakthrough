begin;

alter table public.programmes
  enable row level security;

alter table public.programme_sessions
  enable row level security;

-- Remove existing programme and session policies.

do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'programmes',
        'programme_sessions'
      )
  loop
    execute format(
      'drop policy %I on %I.%I',
      p.policyname,
      p.schemaname,
      p.tablename
    );
  end loop;
end;
$$;

-- Remove anonymous access.

revoke all privileges
on table
  public.programmes,
  public.programme_sessions
from public, anon;

revoke truncate, references, trigger
on table
  public.programmes,
  public.programme_sessions
from authenticated;

grant select, insert, update, delete
on table
  public.programmes,
  public.programme_sessions
to authenticated;

-- Programme ownership.

create policy "Athletes can view own programmes"
on public.programmes
for select
to authenticated
using (
  user_id = auth.uid()
);

create policy "Coaches can view assigned programmes"
on public.programmes
for select
to authenticated
using (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can create assigned programmes"
on public.programmes
for insert
to authenticated
with check (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can update assigned programmes"
on public.programmes
for update
to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can delete assigned programmes"
on public.programmes
for delete
to authenticated
using (
  public.is_assigned_coach(user_id)
);

-- Programme session ownership.
-- Access is inherited from the parent programme.

create policy "Athletes can view own programme sessions"
on public.programme_sessions
for select
to authenticated
using (
  exists (
    select 1
    from public.programmes p
    where p.id = programme_sessions.programme_id
      and p.user_id = auth.uid()
  )
);

create policy "Coaches can manage assigned programme sessions"
on public.programme_sessions
for all
to authenticated
using (
  exists (
    select 1
    from public.programmes p
    where p.id = programme_sessions.programme_id
      and public.is_assigned_coach(p.user_id)
  )
)
with check (
  exists (
    select 1
    from public.programmes p
    where p.id = programme_sessions.programme_id
      and public.is_assigned_coach(p.user_id)
  )
);

-- Support efficient ownership lookups.

create index if not exists programmes_user_id_idx
on public.programmes(user_id);

create index if not exists programme_sessions_programme_id_idx
on public.programme_sessions(programme_id);

commit;