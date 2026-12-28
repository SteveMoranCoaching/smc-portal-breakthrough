begin;

create unique index if not exists
  session_completions_unique_session
on public.session_completions (
  user_id,
  programme_id,
  session_id
);

create unique index if not exists
  workout_logs_unique_session_exercise
on public.workout_logs (
  user_id,
  programme_id,
  session_id,
  lower(trim(exercise_name))
);

commit;
