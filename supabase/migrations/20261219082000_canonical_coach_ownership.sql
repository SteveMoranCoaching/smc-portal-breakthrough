begin;

-- =====================================================
-- 1. Protect profile roles and client ownership
-- =====================================================

revoke insert, update, delete, truncate
on table
  public.profiles,
  public.clients
from public, anon, authenticated;

-- Remove any explicit column-level write privileges.

do $$
declare
  col record;
begin
  for col in
    select table_name, column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name in ('profiles', 'clients')
  loop
    execute format(
      'revoke insert (%I), update (%I)
       on table public.%I
       from public, anon, authenticated',
      col.column_name,
      col.column_name,
      col.table_name
    );
  end loop;
end;
$$;

-- =====================================================
-- 2. Add ownership lookup indexes
-- =====================================================

create index if not exists clients_coach_id_idx
on public.clients (coach_id);

create index if not exists clients_user_id_idx
on public.clients (user_id);

-- =====================================================
-- 3. Reusable coach ownership function
-- =====================================================

create or replace function public.is_assigned_coach(
  p_client_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and p_client_user_id is not null
    and exists (
      select 1
      from public.clients c
      join public.profiles p
        on p.id = c.coach_id
      where c.user_id = p_client_user_id
        and c.coach_id = auth.uid()
        and p.role = 'coach'
    );
$$;

revoke all
on function public.is_assigned_coach(uuid)
from public, anon, authenticated;

grant execute
on function public.is_assigned_coach(uuid)
to authenticated;

-- =====================================================
-- 4. Correct daily metrics coach access
-- =====================================================

drop policy if exists
  "Coaches can view assigned client daily metrics"
on public.client_daily_metrics;

create policy
  "Coaches can view assigned client daily metrics"
on public.client_daily_metrics
for select
to authenticated
using (
  public.is_assigned_coach(user_id)
);

-- =====================================================
-- 5. Correct progress photo metadata access
-- =====================================================

drop policy if exists
  "Coaches can view assigned client progress photos"
on public.progress_photos;

create policy
  "Coaches can view assigned client progress photos"
on public.progress_photos
for select
to authenticated
using (
  public.is_assigned_coach(user_id)
);

commit;