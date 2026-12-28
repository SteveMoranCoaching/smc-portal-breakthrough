begin;

-- Remove legacy workout log policies.

do $$
declare
  p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'workout_logs'
  loop
    execute format(
      'drop policy %I on public.workout_logs',
      p.policyname
    );
  end loop;
end;
$$;

-- Athlete workout log permissions.

create policy "Athletes read own workout logs"
on public.workout_logs
for select
to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes insert own workout logs"
on public.workout_logs
for insert
to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes update own workout logs"
on public.workout_logs
for update
to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
)
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

-- Assigned coach workout log permissions.

create policy "Coaches read assigned workout logs"
on public.workout_logs
for select
to authenticated
using (
  public.is_assigned_coach(user_id)
);

create policy "Coaches update assigned workout logs"
on public.workout_logs
for update
to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);

create policy "Coaches delete assigned workout logs"
on public.workout_logs
for delete
to authenticated
using (
  public.is_assigned_coach(user_id)
);

-- Require coaching membership on remaining
-- private coaching resources.

create policy "Require coaching access for daily metrics"
on public.client_daily_metrics
as restrictive
for all
to authenticated
using (
  public.has_coaching_access()
)
with check (
  public.has_coaching_access()
);

create policy "Require coaching access for progress photos"
on public.progress_photos
as restrictive
for all
to authenticated
using (
  public.has_coaching_access()
)
with check (
  public.has_coaching_access()
);

create policy "Require athlete access for weekly schedule"
on public.client_weekly_session_schedule
as restrictive
for all
to authenticated
using (
  public.is_coaching_athlete()
)
with check (
  public.is_coaching_athlete()
);

commit;