begin;

create or replace function public.protect_coaching_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_data jsonb;
  old_data jsonb;
  allowed_fields text[];
  is_athlete boolean;
  is_coach boolean;
begin

  -- Preserve trusted server-side manual entries.
  if current_setting('role', true) in (
    'service_role', 'postgres', 'supabase_admin'
  ) then
    return new;
  end if;

  if auth.uid() is null then
    raise exception 'Unauthorised coaching operation'
      using errcode = '42501';
  end if;

  new_data := to_jsonb(new);

  is_athlete :=
    new.user_id = auth.uid()
    and public.is_coaching_athlete();

  if tg_op = 'INSERT' then

    if is_athlete is distinct from true then
      raise exception 'Invalid submission owner'
        using errcode = '42501';
    end if;

    -- Prevent forged coach submissions and feedback.
    if new_data ->> 'coach_feedback' is not null
      or new_data ->> 'coach_id' is not null
      or coalesce(
        (new_data ->> 'manual_entry')::boolean, false
      )
      or coalesce(
        (new_data ->> 'reviewed')::boolean, false
      )
      or coalesce(
        (new_data ->> 'feedback_read')::boolean, false
      )
      or coalesce(
        (new_data ->> 'feedback_seen')::boolean, false
      )
      or coalesce(
        new_data ->> 'submitted_by', 'client'
      ) <> 'client'
      or coalesce(
        new_data ->> 'source', 'client_workout'
      ) <> 'client_workout'
    then
      raise exception 'Invalid submission metadata'
        using errcode = '42501';
    end if;

    -- Validate programme and session ownership.
    if tg_table_name in (
      'workout_logs',
      'session_completions',
      'exercise_pbs'
    ) then
      if not exists (
        select 1
        from public.programmes p
        join public.programme_sessions s
          on s.programme_id = p.id
        where p.id =
          (new_data ->> 'programme_id')::uuid
          and s.id =
          (new_data ->> 'session_id')::uuid
          and p.user_id = auth.uid()
      ) then
        raise exception 'Invalid programme or session'
          using errcode = '42501';
      end if;
    end if;

    -- Athlete-generated PBs must await approval.
    if tg_table_name = 'exercise_pbs' then
      if new_data ->> 'team_feed_status'
          is distinct from 'pending'
        or new_data ->> 'approved_by' is not null
        or new_data ->> 'approved_at' is not null
      then
        raise exception 'Invalid PB approval state'
          using errcode = '42501';
      end if;
    end if;

    new.created_at := now();

    return new;
  end if;

  old_data := to_jsonb(old);

  is_coach := public.is_assigned_coach(old.user_id);

  -- Assigned coach updates.
  if is_coach then

    case tg_table_name

      when 'workout_logs' then
        allowed_fields := array[
          'coach_feedback',
          'reviewed',
          'feedback_read'
        ];

      when 'check_ins' then
        allowed_fields := array[
          'coach_feedback',
          'reviewed',
          'feedback_seen'
        ];

      when 'session_completions' then
        allowed_fields := array[
          'coach_feedback',
          'feedback_read'
        ];

      when 'exercise_pbs' then
        allowed_fields := array[
          'team_feed_status',
          'approved_at',
          'approved_by'
        ];

      else
        raise exception 'Unsupported coaching record'
          using errcode = '42501';

    end case;

    if (new_data - allowed_fields)
      is distinct from
      (old_data - allowed_fields)
    then
      raise exception 'Protected coaching metadata'
        using errcode = '42501';
    end if;

    if tg_table_name = 'exercise_pbs' then

      if new.approved_by is distinct from auth.uid()
        or new.team_feed_status not in (
          'approved', 'dismissed'
        )
      then
        raise exception 'Invalid PB approval'
          using errcode = '42501';
      end if;

      if new.team_feed_status = 'approved' then

        if not public.is_smc_coach() then
          raise exception 'SMC membership required'
            using errcode = '42501';
        end if;

        new.approved_at := now();

      else
        new.approved_at := null;
      end if;

    elsif new_data -> 'coach_feedback'
      is distinct from old_data -> 'coach_feedback'
    then

      if tg_table_name = 'check_ins' then
        new.feedback_seen := false;
      else
        new.feedback_read := false;
      end if;

    end if;

    return new;
  end if;

  -- Athlete updates.
  if is_athlete is distinct from true
    or old.user_id is distinct from auth.uid()
  then
    raise exception 'Unauthorised coaching update'
      using errcode = '42501';
  end if;

  case tg_table_name

    when 'workout_logs' then

      allowed_fields := array[
        'sets_completed',
        'notes',
        'reviewed',
        'feedback_read'
      ];

      if new.reviewed is distinct from old.reviewed
        and new.reviewed is distinct from false
      then
        raise exception 'Only coaches may review logs'
          using errcode = '42501';
      end if;

      if new.feedback_read
          is distinct from old.feedback_read
        and new.feedback_read is distinct from true
      then
        raise exception 'Invalid feedback acknowledgement'
          using errcode = '42501';
      end if;

    when 'check_ins' then

      allowed_fields := array[
        'bodyweight',
        'feedback_seen'
      ];

      if new.feedback_seen
          is distinct from old.feedback_seen
        and new.feedback_seen is distinct from true
      then
        raise exception 'Invalid feedback acknowledgement'
          using errcode = '42501';
      end if;

    when 'session_completions' then

      allowed_fields := array[
        'completed',
        'session_rating',
        'duration_minutes',
        'notes',
        'feedback_read'
      ];

      if new.feedback_read
          is distinct from old.feedback_read
        and new.feedback_read is distinct from true
      then
        raise exception 'Invalid feedback acknowledgement'
          using errcode = '42501';
      end if;

    else
      raise exception 'Athlete update not permitted'
        using errcode = '42501';

  end case;

  if (new_data - allowed_fields)
    is distinct from
    (old_data - allowed_fields)
  then
    raise exception 'Protected coaching metadata'
      using errcode = '42501';
  end if;

  -- Protect the contents of manual coach submissions.
  -- Feedback acknowledgement remains available.
  if coalesce(
    (old_data ->> 'manual_entry')::boolean, false
  ) then

    if (
      new_data - array['feedback_read', 'feedback_seen']
    ) is distinct from (
      old_data - array['feedback_read', 'feedback_seen']
    ) then
      raise exception 'Manual coach entry is protected'
        using errcode = '42501';
    end if;

  end if;

  -- Edited workout data must return to the review queue.
  if tg_table_name = 'workout_logs' then
    if new.sets_completed is distinct from old.sets_completed
      or new.notes is distinct from old.notes
    then
      new.reviewed := false;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_coaching_record()
from public, anon, authenticated;

do $$
declare
  target_table text;
begin
  foreach target_table in array array[
    'workout_logs',
    'check_ins',
    'session_completions',
    'exercise_pbs'
  ]
  loop
    execute format(
      'drop trigger if exists protect_coaching_record
       on public.%I',
      target_table
    );

    execute format(
      'create trigger protect_coaching_record
       before insert or update on public.%I
       for each row
       execute function public.protect_coaching_record()',
      target_table
    );
  end loop;
end;
$$;

-- Allow completion feedback and legitimate workout resaves.
-- The trigger restricts which fields can be modified.

create policy "Athletes update own session completions"
on public.session_completions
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

create policy "Coaches update assigned session completions"
on public.session_completions
for update
to authenticated
using (
  public.is_assigned_coach(user_id)
)
with check (
  public.is_assigned_coach(user_id)
);

grant update on public.session_completions
to authenticated;

commit;