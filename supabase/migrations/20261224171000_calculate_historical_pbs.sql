begin;

create or replace function
smc_amend_private.calculate_historical_pbs(
  p_user_id uuid,
  p_exercise_name text
)
returns table (
  programme_id uuid,
  session_id uuid,
  exercise_name text,
  pb_type text,
  weight numeric,
  reps integer,
  estimated_1rm numeric,
  previous_best numeric,
  performance_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $function$

with historical_logs as (
  select
    wl.id as log_id,
    wl.programme_id,
    wl.session_id,
    wl.exercise_name,
    wl.sets_completed,
    coalesce(
      sc.created_at,
      wl.created_at
    ) as performance_at
  from public.workout_logs wl
  left join public.session_completions sc
    on sc.user_id = wl.user_id
    and sc.programme_id = wl.programme_id
    and sc.session_id = wl.session_id
    and sc.completed = true
  where wl.user_id = p_user_id
    and lower(trim(wl.exercise_name))
      = lower(trim(p_exercise_name))
    and smc_amend_private.is_main_lift(
      wl.exercise_name
    )
),

ordered_logs as (
  select
    hl.*,
    row_number() over (
      order by
        hl.performance_at,
        hl.log_id
    ) as workout_order
  from historical_logs hl
),

parsed_sets as (
  select
    ol.log_id,
    ol.programme_id,
    ol.session_id,
    ol.exercise_name,
    ol.performance_at,
    ol.workout_order,
    entry.set_order,
    smc_amend_private.number_or_zero(
      entry.set_data ->> 'weight'
    ) as weight,
    smc_amend_private.number_or_zero(
      entry.set_data ->> 'reps'
    ) as reps
  from ordered_logs ol
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(ol.sets_completed) = 'array'
      then ol.sets_completed
      else '[]'::jsonb
    end
  ) with ordinality
    as entry(set_data, set_order)
),

valid_sets as (
  select
    ps.*,
    round(
      ps.weight * (1 + ps.reps / 30)
    ) as estimated_1rm
  from parsed_sets ps
  where ps.weight > 0
    and ps.reps > 0
    and ps.reps = trunc(ps.reps)
    and ps.reps <= 2147483647
),

compared_sets as (
  select
    vs.*,

    coalesce((
      select max(previous.weight)
      from valid_sets previous
      where previous.workout_order
        < vs.workout_order
    ), 0) as previous_heaviest,

    coalesce((
      select max(previous.weight)
      from valid_sets previous
      where previous.workout_order
        < vs.workout_order
        and previous.reps = vs.reps
    ), 0) as previous_rep_best

  from valid_sets vs
),

heaviest_candidates as (
  select
    cs.*,
    row_number() over (
      partition by cs.log_id
      order by
        cs.weight desc,
        cs.set_order asc
    ) as candidate_rank
  from compared_sets cs
),

rep_candidates as (
  select
    cs.*,
    row_number() over (
      partition by cs.log_id
      order by
        cs.weight desc,
        cs.reps desc,
        cs.set_order asc
    ) as candidate_rank
  from compared_sets cs
  where cs.weight > cs.previous_rep_best
),

calculated_pbs as (
  select
    hc.programme_id,
    hc.session_id,
    hc.exercise_name,
    'heaviest'::text as pb_type,
    hc.weight,
    hc.reps::integer as reps,
    hc.estimated_1rm,
    hc.previous_heaviest as previous_best,
    hc.performance_at
  from heaviest_candidates hc
  where hc.candidate_rank = 1
    and hc.weight > hc.previous_heaviest

  union all

  select
    rc.programme_id,
    rc.session_id,
    rc.exercise_name,
    'rep'::text as pb_type,
    rc.weight,
    rc.reps::integer as reps,
    rc.estimated_1rm,
    rc.previous_rep_best as previous_best,
    rc.performance_at
  from rep_candidates rc
  where rc.candidate_rank = 1
)

select
  cp.programme_id,
  cp.session_id,
  cp.exercise_name,
  cp.pb_type,
  cp.weight,
  cp.reps,
  cp.estimated_1rm,
  cp.previous_best,
  cp.performance_at
from calculated_pbs cp
order by
  cp.performance_at,
  cp.session_id,
  case
    when cp.pb_type = 'heaviest' then 1
    else 2
  end;

$function$;

revoke all on function
smc_amend_private.calculate_historical_pbs(uuid, text)
from public, anon, authenticated, service_role;

commit;