begin;

create or replace function
smc_amend_private.reconcile_historical_pbs(
  p_user_id uuid,
  p_exercise_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_exercise_key text;
  v_calculated record;
  v_existing_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_deleted integer := 0;
  v_affected integer := 0;
begin

  v_exercise_key :=
    lower(trim(p_exercise_name));

  if auth.uid() is null
    or p_user_id is distinct from auth.uid()
    or public.is_coaching_athlete()
      is distinct from true
  then
    raise exception
      'Unauthorised PB reconciliation'
      using errcode = '42501';
  end if;

  if nullif(v_exercise_key, '') is null
    or smc_amend_private.is_main_lift(
      p_exercise_name
    ) is distinct from true
  then
    raise exception
      'Invalid PB reconciliation exercise';
  end if;

  -- Prevent concurrent PB writes during reconciliation.
  lock table public.exercise_pbs
    in share row exclusive mode;

  -- Refuse to remove historical PBs whose source
  -- workout cannot be identified.
  if exists (
    select 1
    from public.exercise_pbs ep
    where ep.user_id = p_user_id
      and lower(trim(ep.exercise_name))
        = v_exercise_key
      and ep.pb_type in ('heaviest', 'rep')
      and not exists (
        select 1
        from public.workout_logs wl
        where wl.user_id = ep.user_id
          and wl.programme_id = ep.programme_id
          and wl.session_id = ep.session_id
          and lower(trim(wl.exercise_name))
            = v_exercise_key
      )
  ) then
    raise exception
      'Historical PB source workout not found';
  end if;

  insert into smc_amend_private.pb_write_scope (
    transaction_id,
    user_id,
    exercise_key
  )
  values (
    txid_current(),
    p_user_id,
    v_exercise_key
  );

  -- Remove PB records that no longer qualify.
  delete from public.exercise_pbs ep
  where ep.user_id = p_user_id
    and lower(trim(ep.exercise_name))
      = v_exercise_key
    and ep.pb_type in ('heaviest', 'rep')
    and not exists (
      select 1
      from smc_amend_private.calculate_historical_pbs(
        p_user_id,
        p_exercise_name
      ) cp
      where cp.programme_id = ep.programme_id
        and cp.session_id = ep.session_id
        and cp.pb_type = ep.pb_type
    );

  get diagnostics v_deleted = row_count;

  for v_calculated in
    select *
    from smc_amend_private.calculate_historical_pbs(
      p_user_id,
      p_exercise_name
    )
  loop

    v_existing_id := null;

    -- Prefer an exact existing record.
    -- Otherwise retain the oldest matching identity.
    select ep.id
    into v_existing_id
    from public.exercise_pbs ep
    where ep.user_id = p_user_id
      and ep.programme_id =
        v_calculated.programme_id
      and ep.session_id =
        v_calculated.session_id
      and lower(trim(ep.exercise_name))
        = v_exercise_key
      and ep.pb_type =
        v_calculated.pb_type
    order by
      (
        ep.weight = v_calculated.weight
        and ep.reps = v_calculated.reps
        and ep.estimated_1rm =
          v_calculated.estimated_1rm
      ) desc,
      ep.created_at asc,
      ep.id asc
    limit 1;

    if v_existing_id is not null then

      -- Remove duplicate historical records
      -- while preserving the selected record.
      delete from public.exercise_pbs ep
      where ep.user_id = p_user_id
        and ep.programme_id =
          v_calculated.programme_id
        and ep.session_id =
          v_calculated.session_id
        and lower(trim(ep.exercise_name))
          = v_exercise_key
        and ep.pb_type =
          v_calculated.pb_type
        and ep.id <> v_existing_id;

      get diagnostics v_affected = row_count;

      v_deleted := v_deleted + v_affected;

      update public.exercise_pbs ep
      set
        weight = v_calculated.weight,
        reps = v_calculated.reps,
        estimated_1rm =
          v_calculated.estimated_1rm,
        previous_best =
          v_calculated.previous_best
      where ep.id = v_existing_id
        and ep.user_id = p_user_id
        and (
          ep.weight is distinct from
            v_calculated.weight
          or ep.reps is distinct from
            v_calculated.reps
          or ep.estimated_1rm is distinct from
            v_calculated.estimated_1rm
          or ep.previous_best is distinct from
            v_calculated.previous_best
        );

      get diagnostics v_affected = row_count;

      v_updated := v_updated + v_affected;

    else

      insert into public.exercise_pbs (
        user_id,
        programme_id,
        session_id,
        exercise_name,
        pb_type,
        weight,
        reps,
        estimated_1rm,
        previous_best,
        created_at,
        team_feed_status
      )
      values (
        p_user_id,
        v_calculated.programme_id,
        v_calculated.session_id,
        v_calculated.exercise_name,
        v_calculated.pb_type,
        v_calculated.weight,
        v_calculated.reps,
        v_calculated.estimated_1rm,
        v_calculated.previous_best,
        v_calculated.performance_at,
        'pending'
      );

      v_inserted := v_inserted + 1;

    end if;

  end loop;

  delete from smc_amend_private.pb_write_scope
  where transaction_id = txid_current()
    and user_id = p_user_id
    and exercise_key = v_exercise_key;

  return jsonb_build_object(
    'exercise_name', p_exercise_name,
    'inserted', v_inserted,
    'updated', v_updated,
    'deleted', v_deleted
  );

end;
$function$;

revoke all on function
smc_amend_private.reconcile_historical_pbs(
  uuid, text
)
from public, anon, authenticated, service_role;

commit;