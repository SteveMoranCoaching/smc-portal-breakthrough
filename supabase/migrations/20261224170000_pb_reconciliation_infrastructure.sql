begin;

create schema if not exists smc_amend_private;

revoke all on schema smc_amend_private
from public, anon, authenticated, service_role;

create table smc_amend_private.pb_write_scope (
  transaction_id bigint primary key,
  user_id uuid not null,
  exercise_key text not null
);

alter table smc_amend_private.pb_write_scope
enable row level security;

revoke all on smc_amend_private.pb_write_scope
from public, anon, authenticated, service_role;

create or replace function smc_amend_private.is_main(
  p_exercise jsonb
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(trim(coalesce(
    nullif(p_exercise ->> 'section', ''),
    nullif(p_exercise ->> 'type', ''),
    nullif(p_exercise ->> 'category', ''),
    'main'
  ))) not in (
    'warmup',
    'warm-up',
    'warm up',
    'mobility',
    'activation',
    'stretch',
    'stretches',
    'post-session-stretch',
    'post session stretch',
    'post_session_stretch',
    'cooldown',
    'cool-down',
    'cool down',
    'circuit',
    'circuit block',
    'conditioning circuit',
    'superset',
    'super set',
    'super-set',
    'paired set'
  );
$$;

create or replace function smc_amend_private.is_main_lift(
  p_exercise_name text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    (
      lower(trim(p_exercise_name)) like '%squat%'
      and lower(trim(p_exercise_name)) not like '%split squat%'
      and lower(trim(p_exercise_name)) not like '%hack squat%'
      and lower(trim(p_exercise_name)) not like '%belt squat%'
      and lower(trim(p_exercise_name)) not like '%goblet squat%'
    )
    or
    (
      lower(trim(p_exercise_name)) like '%bench%'
      and lower(trim(p_exercise_name)) like '%barbell%'
      and lower(trim(p_exercise_name)) not like '%incline%'
      and lower(trim(p_exercise_name)) not like '%decline%'
    )
    or
    (
      lower(trim(p_exercise_name)) like '%deadlift%'
    );
$$;

create or replace function smc_amend_private.number_or_zero(
  p_value text
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null
     or trim(p_value) = ''
  then
    return 0;
  end if;

  if trim(p_value) !~
    '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$'
  then
    return 0;
  end if;

  return trim(p_value)::numeric;

exception
  when invalid_text_representation
    or numeric_value_out_of_range
  then
    return 0;
end;
$$;

revoke all on all functions
in schema smc_amend_private
from public, anon, authenticated, service_role;

commit;