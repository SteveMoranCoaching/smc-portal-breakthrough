begin;

-- Remove destructive and unnecessary privileges
-- from ordinary application users.

revoke truncate, references, trigger
on table
  public.profiles,
  public.clients,
  public.messages,
  public.programmes,
  public.programme_sessions,
  public.session_completions,
  public.exercise_pbs,
  public.exercise_videos,
  public.workout_logs,
  public.check_ins
from public, anon, authenticated;

-- Programmes and sessions are private coaching data.
-- Anonymous users do not require access.

revoke all privileges
on table
  public.programmes,
  public.programme_sessions
from public, anon;

-- Remove any explicit anonymous column-level grants.

do $$
declare
  col record;
begin
  for col in
    select table_name, column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name in (
        'programmes',
        'programme_sessions'
      )
  loop
    execute format(
      'revoke all privileges (%I) on table public.%I from public, anon',
      col.column_name,
      col.table_name
    );
  end loop;
end;
$$;

commit;