begin;

drop policy if exists
  "Coaches can view all workout logs"
  on public.workout_logs;

drop policy if exists
  "Coaches can update all workout logs"
  on public.workout_logs;

drop policy if exists
  "Coaches can delete workout logs"
  on public.workout_logs;

create policy "Coaches can view assigned athlete workout logs"
on public.workout_logs
for select
to authenticated
using (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can update assigned athlete workout logs"
on public.workout_logs
for update
to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can delete assigned athlete workout logs"
on public.workout_logs
for delete
to authenticated
using (
  public.is_assigned_coach(user_id)
);

commit;