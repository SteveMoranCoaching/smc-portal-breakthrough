revoke all on function public.amend_completed_workout(
  uuid, uuid, jsonb, jsonb,
  integer, text, integer, text
) from public, anon, authenticated;