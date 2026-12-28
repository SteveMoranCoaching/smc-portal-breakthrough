begin;

create or replace function
smc_amend_private.performance_signature(
  p_sets jsonb
)
returns jsonb
language sql
immutable
set search_path = ''
as $function$

  select coalesce(
    jsonb_agg(
      jsonb_build_array(
        parsed.weight,
        parsed.reps
      )
      order by parsed.set_order
    ),
    '[]'::jsonb
  )
  from (
    select
      entry.set_order,
      smc_amend_private.number_or_zero(
        entry.set_data ->> 'weight'
      ) as weight,
      smc_amend_private.number_or_zero(
        entry.set_data ->> 'reps'
      ) as reps
    from jsonb_array_elements(
      case
        when jsonb_typeof(p_sets) = 'array'
        then p_sets
        else '[]'::jsonb
      end
    ) with ordinality
      as entry(set_data, set_order)
  ) parsed
  where parsed.weight > 0
    and parsed.reps > 0;

$function$;

revoke all on function
smc_amend_private.performance_signature(jsonb)
from public, anon, authenticated, service_role;

commit;