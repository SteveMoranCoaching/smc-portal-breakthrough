begin;

create table public.check_in_drafts (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references auth.users(id) on delete cascade,

  week_start date not null,

  payload jsonb not null default '{}'::jsonb,

  revision bigint not null default 1,

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now(),

  constraint check_in_drafts_user_week_unique
    unique (user_id, week_start),

  constraint check_in_drafts_monday_only
    check (extract(isodow from week_start) = 1),

  constraint check_in_drafts_payload_object
    check (jsonb_typeof(payload) = 'object'),

  constraint check_in_drafts_payload_size
    check (octet_length(payload::text) <= 65536),

  constraint check_in_drafts_revision_positive
    check (revision >= 1)
);

alter table public.check_in_drafts
enable row level security;

revoke all on table public.check_in_drafts
from public, anon, authenticated, service_role;

grant select on table public.check_in_drafts
to authenticated;

grant select, insert, update, delete
on table public.check_in_drafts
to service_role;

create policy "Athletes can read own check-in drafts"
on public.check_in_drafts
for select
to authenticated
using (
  user_id = auth.uid()
  and public.is_coaching_athlete()
);

commit;