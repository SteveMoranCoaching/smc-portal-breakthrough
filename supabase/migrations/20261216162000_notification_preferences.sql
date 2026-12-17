
begin;

create table public.notification_preferences (
  user_id uuid primary key
    references auth.users(id)
    on delete cascade,

  message_notifications boolean
    not null default true,

  message_previews boolean
    not null default true,

  community_notifications boolean
    not null default true,

  workout_reminders boolean
    not null default true,

  checkin_reminders boolean
    not null default true,

  programme_notifications boolean
    not null default true,

  updated_at timestamptz
    not null default now()
);

alter table public.notification_preferences
  enable row level security;

revoke all on table
  public.notification_preferences
  from public, anon, authenticated;

grant select, insert, update
  on public.notification_preferences
  to authenticated;

grant select
  on public.notification_preferences
  to service_role;

create policy "Users can read own notification preferences"
on public.notification_preferences
for select
to authenticated
using (
  (select auth.uid()) = user_id
);

create policy "Users can create own notification preferences"
on public.notification_preferences
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
);

create policy "Users can update own notification preferences"
on public.notification_preferences
for update
to authenticated
using (
  (select auth.uid()) = user_id
)
with check (
  (select auth.uid()) = user_id
);

create function public.set_notification_preferences_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger notification_preferences_updated_at
before update on public.notification_preferences
for each row
execute function
  public.set_notification_preferences_updated_at();

commit;
