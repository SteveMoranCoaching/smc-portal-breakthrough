begin;

grant select, insert
on table public.exercise_pbs
to service_role;

commit;
