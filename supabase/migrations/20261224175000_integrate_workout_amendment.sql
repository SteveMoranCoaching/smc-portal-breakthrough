begin;

-- Move the existing amendment implementation
-- behind the private execution boundary.

alter function public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
set schema smc_amend_private;

alter function smc_amend_private.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
rename to apply_workout_changes;

revoke all on function
smc_amend_private.apply_workout_changes(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
from public, anon, authenticated, service_role;


-- Controlled public entry point.

create or replace function public.amend_completed_workout(
  p_programme_id uuid,
  p_session_id uuid,
  p_expected_logs jsonb,
  p_changes jsonb,
  p_expected_rating integer,
  p_expected_notes text,
  p_session_rating integer,
  p_session_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare

  v_user_id uuid := auth.uid();

  v_change jsonb;
  v_set jsonb;
  v_exercise_name text;
  v_old_sets jsonb;
  v_new_sets jsonb;

  v_affected_exercises text[] := array[]::text[];

  v_result jsonb;
  v_pb_result jsonb;
  v_pb_results jsonb := '[]'::jsonb;

begin

  -- Explicit authentication and membership validation.

  if v_user_id is null
    or public.is_coaching_athlete()
      is distinct from true
  then
    raise exception
      'Unauthorised workout amendment'
      using errcode = '42501';
  end if;

  -- Explicit programme and session ownership.

  if not exists (
    select 1
    from public.programmes p
    join public.programme_sessions s
      on s.programme_id = p.id
    where p.id = p_programme_id
      and s.id = p_session_id
      and p.user_id = v_user_id
  ) then
    raise exception
      'Invalid programme or session'
      using errcode = '42501';
  end if;

  -- Validate amendment structure.

  if jsonb_typeof(p_expected_logs)
      is distinct from 'array'
    or jsonb_typeof(p_changes)
      is distinct from 'array'
  then
    raise exception
      'Invalid amendment payload';
  end if;

  -- Serialise amendments against other database
  -- writes while the transaction is running.

  lock table public.workout_logs
    in share row exclusive mode;

  lock table public.session_completions
    in share row exclusive mode;

  lock table public.exercise_pbs
    in share row exclusive mode;

  -- Identify exercises requiring PB reconciliation.

  for v_change in
    select value
    from jsonb_array_elements(p_changes)
  loop

    if jsonb_typeof(v_change)
      is distinct from 'object'
    then
      raise exception
        'Invalid exercise amendment';
    end if;

    v_exercise_name :=
      trim(v_change ->> 'exercise_name');

    v_new_sets :=
      v_change -> 'sets_completed';

    if nullif(v_exercise_name, '') is null
      or jsonb_typeof(v_new_sets)
        is distinct from 'array'
    then
      raise exception
        'Invalid exercise amendment';
    end if;

    -- Only main exercises may be amended
    -- through the workout logging engine.

    if not exists (
      select 1
      from public.programme_sessions s
      cross join lateral
        jsonb_array_elements(s.exercises)
        as exercise
      where s.id = p_session_id
        and s.programme_id = p_programme_id
        and lower(trim(exercise ->> 'name'))
          = lower(v_exercise_name)
        and smc_amend_private.is_main(exercise)
    ) then
      raise exception
        'Invalid main exercise amendment';
    end if;

    -- Validate individual set structure.

    for v_set in
      select value
      from jsonb_array_elements(v_new_sets)
    loop

      if jsonb_typeof(v_set)
        is distinct from 'object'
      then
        raise exception
          'Invalid workout set';
      end if;

      if exists (
        select 1
        from jsonb_each(v_set) as field
        where jsonb_typeof(field.value)
          not in ('string', 'number', 'null')
      ) then
        raise exception
          'Invalid workout set value';
      end if;

    end loop;

    -- Retrieve original performance.

    select wl.sets_completed
    into v_old_sets
    from public.workout_logs wl
    where wl.user_id = v_user_id
      and wl.programme_id = p_programme_id
      and wl.session_id = p_session_id
      and lower(trim(wl.exercise_name))
        = lower(v_exercise_name);

    -- Notes and RPE changes alone do not
    -- require PB reconciliation.

    if smc_amend_private.is_main_lift(
      v_exercise_name
    )
    and smc_amend_private.performance_signature(
      v_old_sets
    ) is distinct from
    smc_amend_private.performance_signature(
      v_new_sets
    )
    then

      -- Fail safely where historical exercise
      -- eligibility cannot be established.

      if exists (
        select 1
        from public.workout_logs wl
        where wl.user_id = v_user_id
          and lower(trim(wl.exercise_name))
            = lower(v_exercise_name)
          and not exists (
            select 1
            from public.programme_sessions s
            cross join lateral
              jsonb_array_elements(s.exercises)
              as exercise
            where s.id = wl.session_id
              and s.programme_id = wl.programme_id
              and lower(trim(exercise ->> 'name'))
                = lower(v_exercise_name)
              and smc_amend_private.is_main(exercise)
          )
      ) then
        raise exception
          'Historical exercise eligibility requires verification';
      end if;

      if not (
        lower(v_exercise_name)
        = any(v_affected_exercises)
      ) then

        v_affected_exercises :=
          array_append(
            v_affected_exercises,
            lower(v_exercise_name)
          );

      end if;

    end if;

  end loop;

  -- Execute the existing atomic amendment logic.
  -- Retains ownership, stale snapshot and manual
  -- coach entry protections.

  v_result :=
    smc_amend_private.apply_workout_changes(
      p_programme_id,
      p_session_id,
      p_expected_logs,
      p_changes,
      p_expected_rating,
      p_expected_notes,
      p_session_rating,
      p_session_notes
    );

  -- Reconcile affected PB histories inside
  -- the same database transaction.

  foreach v_exercise_name
    in array v_affected_exercises
  loop

    v_pb_result :=
      smc_amend_private.reconcile_historical_pbs(
        v_user_id,
        v_exercise_name
      );

    v_pb_results :=
      v_pb_results
      || jsonb_build_array(v_pb_result);

  end loop;

  return v_result || jsonb_build_object(
    'pb_reconciliation',
    v_pb_results
  );

end;
$function$;


-- Keep the public RPC disabled pending testing.

revoke all on function
public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
from public, anon, authenticated, service_role;

commit;