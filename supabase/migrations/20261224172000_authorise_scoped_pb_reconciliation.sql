begin;

do $migration$
declare
  v_definition text;
  v_original text;
  v_replacement text;
begin

  select pg_get_functiondef(
    'public.protect_coaching_record()'::regprocedure
  )
  into v_definition;

  v_original := $original$
  if auth.uid() is null then
$original$;

  v_replacement := $replacement$

  -- Permit historical PB corrections only within
  -- an explicitly authorised private transaction scope.
  if tg_table_schema = 'public'
    and tg_table_name = 'exercise_pbs'
    and tg_op in ('INSERT', 'UPDATE')
  then

    if auth.uid() is not null
      and public.is_coaching_athlete()
      and new.user_id = auth.uid()
      and exists (
        select 1
        from smc_amend_private.pb_write_scope scope
        where scope.transaction_id = txid_current()
          and scope.user_id = auth.uid()
          and scope.exercise_key =
            lower(trim(new.exercise_name))
      )
    then

      if tg_op = 'UPDATE' then

        if new.id is distinct from old.id
          or new.user_id is distinct from old.user_id
          or new.programme_id
            is distinct from old.programme_id
          or new.session_id
            is distinct from old.session_id
          or new.exercise_name
            is distinct from old.exercise_name
          or new.pb_type is distinct from old.pb_type
          or new.team_feed_status
            is distinct from old.team_feed_status
          or new.approved_at
            is distinct from old.approved_at
          or new.approved_by
            is distinct from old.approved_by
        then
          raise exception
            'Protected PB reconciliation metadata'
            using errcode = '42501';
        end if;

      end if;

      if tg_op = 'INSERT' then

        if new.team_feed_status
            is distinct from 'pending'
          or new.approved_at is not null
          or new.approved_by is not null
        then
          raise exception
            'Invalid historical PB metadata'
            using errcode = '42501';
        end if;

      end if;

      if new.pb_type not in ('heaviest', 'rep')
        or new.weight <= 0
        or new.reps <= 0
        or new.estimated_1rm <= 0
        or new.previous_best is null
        or new.previous_best < 0
        or new.previous_best >= new.weight
      then
        raise exception
          'Invalid historical PB values';
      end if;

      if not exists (
        select 1
        from public.programmes p
        join public.programme_sessions s
          on s.programme_id = p.id
        where p.id = new.programme_id
          and s.id = new.session_id
          and p.user_id = auth.uid()
      ) then
        raise exception
          'Invalid historical PB ownership'
          using errcode = '42501';
      end if;

      return new;

    end if;

  end if;

  if auth.uid() is null then
$replacement$;

  if v_definition is null then
    raise exception
      'Existing coaching protection function not found';
  end if;

  if (
    length(v_definition)
    - length(replace(
      v_definition,
      v_original,
      ''
    ))
  ) <> length(v_original)
  then
    raise exception
      'Unexpected coaching protection function structure';
  end if;

  execute replace(
    v_definition,
    v_original,
    v_replacement
  );

end;
$migration$;

revoke all on function public.protect_coaching_record()
from public, anon, authenticated;

commit;