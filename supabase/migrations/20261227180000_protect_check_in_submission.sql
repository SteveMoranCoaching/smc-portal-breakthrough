begin;

-- Shared transaction lock for weekly check-in operations.

create or replace function public.lock_check_in_athlete(
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'smc-weekly-check-in:' || p_user_id::text,
      0
    )
  );
end;
$$;


-- Revision-safe draft persistence.

create or replace function public.save_weekly_check_in_draft(
  p_user_id uuid,
  p_week_start date,
  p_expected_revision bigint,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_week_start date;
  v_start timestamptz;
  v_end timestamptz;
  v_draft public.check_in_drafts%rowtype;
begin
  perform public.lock_check_in_athlete(p_user_id);

  v_now := pg_catalog.clock_timestamp();

  v_week_start :=
    date_trunc(
      'week',
      v_now at time zone 'Europe/London'
    )::date;

  v_start :=
    v_week_start::timestamp
    at time zone 'Europe/London';

  v_end :=
    (v_week_start + 7)::timestamp
    at time zone 'Europe/London';

  if p_week_start is distinct from v_week_start then
    return jsonb_build_object(
      'code', 'WEEK_CHANGED',
      'weekKey', v_week_start
    );
  end if;

  if exists (
    select 1
    from public.check_ins
    where user_id = p_user_id
      and created_at >= v_start
      and created_at < v_end
  ) then
    return jsonb_build_object(
      'code', 'ALREADY_SUBMITTED'
    );
  end if;

  if p_expected_revision is null
     or p_expected_revision < 0
     or p_expected_revision >= 9007199254740991
     or p_payload is null
     or jsonb_typeof(p_payload) <> 'object'
     or octet_length(p_payload::text) > 65536
  then
    raise exception 'Invalid draft request'
      using errcode = '22023';
  end if;

  select *
  into v_draft
  from public.check_in_drafts
  where user_id = p_user_id
    and week_start = v_week_start;

  if coalesce(v_draft.revision, 0)
     <> p_expected_revision
  then
    return jsonb_build_object(
      'code', 'REVISION_CONFLICT',
      'draft',
        case
          when v_draft.id is null then null
          else to_jsonb(v_draft)
        end
    );
  end if;

  if v_draft.id is null then

    insert into public.check_in_drafts (
      user_id,
      week_start,
      payload,
      revision
    )
    values (
      p_user_id,
      v_week_start,
      p_payload,
      1
    )
    returning * into v_draft;

  else

    update public.check_in_drafts
    set
      payload = p_payload,
      revision = revision + 1,
      updated_at = v_now
    where id = v_draft.id
    returning * into v_draft;

  end if;

  return jsonb_build_object(
    'success', true,
    'draft', to_jsonb(v_draft)
  );
end;
$$;


-- Controlled final athlete submission.

create or replace function public.submit_weekly_check_in(
  p_user_id uuid,
  p_week_start date,
  p_expected_revision bigint,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_week_start date;
  v_start timestamptz;
  v_end timestamptz;
  v_local_day integer;
  v_draft public.check_in_drafts%rowtype;
  v_check_in_id uuid;
begin
  perform public.lock_check_in_athlete(p_user_id);

  v_now := pg_catalog.clock_timestamp();

  v_week_start :=
    date_trunc(
      'week',
      v_now at time zone 'Europe/London'
    )::date;

  v_start :=
    v_week_start::timestamp
    at time zone 'Europe/London';

  v_end :=
    (v_week_start + 7)::timestamp
    at time zone 'Europe/London';

  v_local_day :=
    extract(
      isodow from v_now at time zone 'Europe/London'
    )::integer;

  if p_week_start is distinct from v_week_start then
    return jsonb_build_object(
      'code', 'WEEK_CHANGED',
      'weekKey', v_week_start
    );
  end if;

  if v_local_day not in (5, 6, 7) then
    return jsonb_build_object(
      'code', 'WINDOW_CLOSED'
    );
  end if;

  if exists (
    select 1
    from public.check_ins
    where user_id = p_user_id
      and created_at >= v_start
      and created_at < v_end
  ) then
    return jsonb_build_object(
      'code', 'ALREADY_SUBMITTED'
    );
  end if;

  select *
  into v_draft
  from public.check_in_drafts
  where user_id = p_user_id
    and week_start = v_week_start;

  if p_expected_revision is null
     or p_expected_revision < 1
     or v_draft.id is null
     or v_draft.revision <> p_expected_revision
     or v_draft.payload is distinct from p_payload
  then
    return jsonb_build_object(
      'code', 'REVISION_CONFLICT',
      'draft',
        case
          when v_draft.id is null then null
          else to_jsonb(v_draft)
        end
    );
  end if;

  -- Explicit field mapping prevents forged metadata.

  insert into public.check_ins (
    user_id,
    created_at,
    bodyweight,
    training_rating,
    training_enjoyment,
    pain_niggles,
    pain_notes,
    recovery_rating,
    sleep_hours,
    sleep_quality,
    stress_rating,
    fatigue_rating,
    nutrition_rating,
    weekly_win,
    weekly_challenge,
    support_needed,
    cardio_steps,
    notes,
    reviewed,
    feedback_seen,
    manual_entry,
    submitted_by,
    coach_id
  )
  values (
    p_user_id,
    v_now,
    null,

    nullif(p_payload ->> 'training_rating', '')::integer,

    nullif(p_payload ->> 'training_enjoyment', '')::integer,

    coalesce(
      p_payload ->> 'pain_niggles' = 'yes',
      false
    ),

    case
      when p_payload ->> 'pain_niggles' = 'yes'
      then trim(coalesce(p_payload ->> 'pain_notes', ''))
      else null
    end,

    nullif(p_payload ->> 'recovery_rating', '')::integer,

    nullif(p_payload ->> 'sleep_hours', '')::numeric,

    nullif(p_payload ->> 'sleep_quality', '')::integer,

    nullif(p_payload ->> 'stress_rating', '')::integer,

    nullif(p_payload ->> 'fatigue_rating', '')::integer,

    nullif(p_payload ->> 'nutrition_rating', '')::integer,

    nullif(trim(p_payload ->> 'weekly_win'), ''),

    nullif(trim(p_payload ->> 'weekly_challenge'), ''),

    nullif(trim(p_payload ->> 'support_needed'), ''),

    trim(coalesce(p_payload ->> 'cardio_steps', '')),

    trim(coalesce(p_payload ->> 'notes', '')),

    false,
    false,
    false,
    'client',
    null
  )
  returning id into v_check_in_id;

  delete from public.check_in_drafts
  where user_id = p_user_id
    and week_start = v_week_start;

  return jsonb_build_object(
    'success', true,
    'checkInId', v_check_in_id
  );
end;
$$;


-- Serialise existing trusted manual coach entries
-- against athlete submissions and draft saves.

create or replace function public.lock_check_in_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_check_in_athlete(new.user_id);

  return new;
end;
$$;

drop trigger if exists zz_lock_check_in_insert
on public.check_ins;

create trigger zz_lock_check_in_insert
before insert on public.check_ins
for each row
execute function public.lock_check_in_insert();


-- A manual coach entry also completes the relevant
-- weekly check-in under our existing rules.

create or replace function public.cleanup_manual_check_in_draft()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week_start date;
begin
  if coalesce(new.manual_entry, false)
     or new.submitted_by = 'coach'
  then
    v_week_start :=
      date_trunc(
        'week',
        new.created_at at time zone 'Europe/London'
      )::date;

    delete from public.check_in_drafts
    where user_id = new.user_id
      and week_start = v_week_start;
  end if;

  return new;
end;
$$;

drop trigger if exists cleanup_manual_check_in_draft
on public.check_ins;

create trigger cleanup_manual_check_in_draft
after insert on public.check_ins
for each row
execute function public.cleanup_manual_check_in_draft();


-- Restrict function execution to trusted server paths.

revoke all on function public.lock_check_in_athlete(uuid)
from public, anon, authenticated, service_role;

revoke all on function public.lock_check_in_insert()
from public, anon, authenticated, service_role;

revoke all on function public.cleanup_manual_check_in_draft()
from public, anon, authenticated, service_role;

revoke all on function public.save_weekly_check_in_draft(
  uuid, date, bigint, jsonb
)
from public, anon, authenticated, service_role;

revoke all on function public.submit_weekly_check_in(
  uuid, date, bigint, jsonb
)
from public, anon, authenticated, service_role;

grant execute on function public.save_weekly_check_in_draft(
  uuid, date, bigint, jsonb
)
to service_role;

grant execute on function public.submit_weekly_check_in(
  uuid, date, bigint, jsonb
)
to service_role;


-- Preserve trusted manual coach insertion.

grant select, insert
on public.check_ins
to service_role;


-- Direct athlete insertion is no longer permitted.

revoke insert
on public.check_ins
from public, anon, authenticated;

drop policy if exists "Athletes can insert own check ins"
on public.check_ins;


-- Draft mutations must go through the controlled functions.

revoke insert, update, delete
on public.check_in_drafts
from public, anon, authenticated, service_role;

commit;