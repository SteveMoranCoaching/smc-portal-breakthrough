begin;

drop policy if exists "Coaches can update assigned PBs"
on public.exercise_pbs;

revoke update on table public.exercise_pbs
from authenticated;

commit;
