begin;

alter function public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
set schema smc_amend_private;

alter function smc_amend_private.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
rename to execute_validated_amendment;


revoke all on function
smc_amend_private.execute_validated_amendment(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
from public, anon, authenticated, service_role;


create function public.amend_completed_workout(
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
  v_change jsonb;
  v_set jsonb;
  v_field record;
  v_value text;
  v_number numeric;

begin

  -- Authentication and coaching membership.

  if auth.uid() is null
    or public.is_coaching_athlete()
       is distinct from true
  then
    raise exception 'Unauthorised workout amendment'
      using errcode = '42501';
  end if;


  -- Validate session rating.

  if p_session_rating is not null
    and p_session_rating not between 1 and 10
  then
    raise exception 'Session rating must be between 1 and 10';
  end if;


  -- Validate the amendment payload.

  if jsonb_typeof(p_expected_logs)
       is distinct from 'array'
    or jsonb_typeof(p_changes)
       is distinct from 'array'
  then
    raise exception 'Invalid amendment payload';
  end if;


  for v_change in
    select value
    from jsonb_array_elements(p_changes)
  loop

    if jsonb_typeof(v_change)
         is distinct from 'object'
    then
      raise exception 'Invalid exercise amendment';
    end if;


    -- Only accept supported exercise properties.

    if exists (
      select 1
      from jsonb_object_keys(v_change) as field(key)
      where field.key not in (
        'exercise_name',
        'sets_completed',
        'notes'
      )
    ) then
      raise exception 'Unsupported exercise amendment field';
    end if;


    if jsonb_typeof(v_change -> 'exercise_name')
         is distinct from 'string'
      or nullif(
        trim(v_change ->> 'exercise_name'),
        ''
      ) is null
    then
      raise exception 'Invalid exercise name';
    end if;


    if not (v_change ? 'notes')
      or jsonb_typeof(v_change -> 'notes')
         not in ('string', 'null')
    then
      raise exception 'Invalid exercise notes';
    end if;


    if jsonb_typeof(v_change -> 'sets_completed')
         is distinct from 'array'
    then
      raise exception 'Invalid completed sets';
    end if;


    for v_set in
      select value
      from jsonb_array_elements(
        v_change -> 'sets_completed'
      )
    loop

      if jsonb_typeof(v_set)
           is distinct from 'object'
      then
        raise exception 'Invalid set entry';
      end if;


      for v_field in
        select key, value
        from jsonb_each(v_set)
      loop

        -- Only allow existing workout logging fields.

        if v_field.key not in (
          'weight',
          'bodyweight',
          'height',
          'speed',
          'distance',
          'reps',
          'time',
          'calories',
          'rounds',
          'rpe'
        ) then
          raise exception
            'Unsupported set field: %',
            v_field.key;
        end if;


        if jsonb_typeof(v_field.value)
             not in ('string', 'number', 'null')
        then
          raise exception
            'Invalid value for set field: %',
            v_field.key;
        end if;


        v_value := trim(
          v_field.value #>> '{}'
        );


        -- Empty fields are valid for partially logged sets.

        if v_value is null or v_value = '' then
          continue;
        end if;


        -- PB calculations depend on valid weight and reps.

        if v_field.key in ('weight', 'reps') then

          if v_value !~
            '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)$'
          then
            raise exception
              'Invalid numeric value for %',
              v_field.key;
          end if;

          v_number := v_value::numeric;

          if v_number < 0 then
            raise exception
              '% cannot be negative',
              v_field.key;
          end if;

          if v_field.key = 'reps'
            and (
              v_number <> trunc(v_number)
              or v_number > 2147483647
            )
          then
            raise exception
              'Reps must be a valid whole number';
          end if;

        end if;

      end loop;

    end loop;

  end loop;


  -- Execute the existing atomic amendment engine.

  return smc_amend_private.execute_validated_amendment(
    p_programme_id,
    p_session_id,
    p_expected_logs,
    p_changes,
    p_expected_rating,
    p_expected_notes,
    p_session_rating,
    p_session_notes
  );

end;

$function$;


-- Expose only the validated public entry point.

revoke all on function public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
from public, anon, authenticated, service_role;


grant execute on function public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
)
to authenticated;


commit;