begin;

alter table public.notification_subscriptions
enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'notification_subscriptions'
  loop
    execute format(
      'drop policy %I on public.notification_subscriptions',
      p.policyname
    );
  end loop;
end;
$$;

revoke all on public.notification_subscriptions
from public, anon, authenticated;

grant select, insert, update, delete
on public.notification_subscriptions
to authenticated;

create policy "Coaching users read own subscriptions"
on public.notification_subscriptions
for select
to authenticated
using (
  user_id = auth.uid()
  and public.has_coaching_access()
);

create policy "Coaching users insert own subscriptions"
on public.notification_subscriptions
for insert
to authenticated
with check (
  user_id = auth.uid()
  and public.has_coaching_access()
);

create policy "Coaching users update own subscriptions"
on public.notification_subscriptions
for update
to authenticated
using (
  user_id = auth.uid()
  and public.has_coaching_access()
)
with check (
  user_id = auth.uid()
  and public.has_coaching_access()
);

create policy "Users delete own subscriptions"
on public.notification_subscriptions
for delete
to authenticated
using (
  user_id = auth.uid()
);

commit;