begin;

-- Remove existing policies from the private coaching tables.
-- Rebuild them using canonical ownership.

do $$
declare
  policy_record record;
begin
  for policy_record in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'clients',
        'check_ins',
        'exercise_pbs',
        'exercise_videos',
        'session_completions',
        'user_achievements'
      )
  loop
    execute format(
      'drop policy %I on public.%I',
      policy_record.policyname,
      policy_record.tablename
    );
  end loop;
end;
$$;


-- CLIENT RECORDS

create policy "Athletes can view own client record"
on public.clients
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can view assigned clients"
on public.clients
for select to authenticated
using (
  coach_id = auth.uid()
  and public.is_coaching_coach()
);


-- CHECK-INS

create policy "Athletes can view own check ins"
on public.check_ins
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can insert own check ins"
on public.check_ins
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can update own check ins"
on public.check_ins
for update to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
)
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can manage assigned check ins"
on public.check_ins
for all to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);


-- EXERCISE PBS

create policy "Athletes can view own PBs"
on public.exercise_pbs
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can insert own PBs"
on public.exercise_pbs
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can view assigned PBs"
on public.exercise_pbs
for select to authenticated
using (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can update assigned PBs"
on public.exercise_pbs
for update to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);


-- EXERCISE VIDEOS

create policy "Athletes can view own exercise videos"
on public.exercise_videos
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can insert own exercise videos"
on public.exercise_videos
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can update own exercise videos"
on public.exercise_videos
for update to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
)
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can view assigned exercise videos"
on public.exercise_videos
for select to authenticated
using (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can update assigned exercise videos"
on public.exercise_videos
for update to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);

create policy "Coaches can delete assigned exercise videos"
on public.exercise_videos
for delete to authenticated
using (
  public.is_assigned_coach(user_id)
);


-- SESSION COMPLETIONS

create policy "Athletes can view own session completions"
on public.session_completions
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can insert own session completions"
on public.session_completions
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can view assigned session completions"
on public.session_completions
for select to authenticated
using (
  public.is_assigned_coach(user_id)
);


-- USER ACHIEVEMENTS

create policy "Athletes can view own achievements"
on public.user_achievements
for select to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Athletes can insert own achievements"
on public.user_achievements
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

create policy "Coaches can view assigned achievements"
on public.user_achievements
for select to authenticated
using (
  public.is_assigned_coach(user_id)
);


-- Ensure RLS is enabled.

alter table public.clients enable row level security;
alter table public.check_ins enable row level security;
alter table public.exercise_pbs enable row level security;
alter table public.exercise_videos enable row level security;
alter table public.session_completions enable row level security;
alter table public.user_achievements enable row level security;


-- Remove anonymous table privileges.

revoke all privileges on table
  public.clients,
  public.check_ins,
  public.exercise_pbs,
  public.exercise_videos,
  public.session_completions,
  public.user_achievements
from public, anon;


-- Remove privileges that bypass normal row-level operations.

revoke truncate, references, trigger on table
  public.clients,
  public.check_ins,
  public.exercise_pbs,
  public.exercise_videos,
  public.session_completions,
  public.user_achievements
from authenticated;

commit;