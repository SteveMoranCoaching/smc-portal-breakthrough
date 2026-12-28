begin;

-- Strengthen the existing Media Manager permission helper.
-- Existing media policies and approval RPC inherit this change.

create or replace function public.is_smc_media_coach()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_smc_coach();
$$;

revoke all on function public.is_smc_media_coach()
from public, anon, authenticated;

grant execute on function public.is_smc_media_coach()
to authenticated;


-- Remove existing shared resource policies.

do $$
declare
  policy_record record;
begin
  for policy_record in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'team_feed_posts',
        'team_feed_comments',
        'team_feed_reactions',
        'exercise_demo_videos',
        'coaching_enquiries',
        'achievement_definitions'
      )
  loop
    execute format(
      'drop policy %I on public.%I',
      policy_record.policyname,
      policy_record.tablename
    );
  end loop;
end;
$$;


-- COMMUNITY POSTS

create policy "SMC members can view community posts"
on public.team_feed_posts
for select to authenticated
using (public.is_smc_member());

create policy "SMC coaches can create community posts"
on public.team_feed_posts
for insert to authenticated
with check (public.is_smc_coach());


-- COMMUNITY COMMENTS

create policy "SMC members can view community comments"
on public.team_feed_comments
for select to authenticated
using (public.is_smc_member());

create policy "SMC members can add own comments"
on public.team_feed_comments
for insert to authenticated
with check (
  public.is_smc_member()
  and user_id = auth.uid()
);

create policy "SMC members can update own comments"
on public.team_feed_comments
for update to authenticated
using (
  public.is_smc_member()
  and user_id = auth.uid()
)
with check (
  public.is_smc_member()
  and user_id = auth.uid()
);

create policy "SMC members can delete own comments"
on public.team_feed_comments
for delete to authenticated
using (
  public.is_smc_member()
  and user_id = auth.uid()
);


-- COMMUNITY REACTIONS

create policy "SMC members can view community reactions"
on public.team_feed_reactions
for select to authenticated
using (public.is_smc_member());

create policy "SMC members can add own reactions"
on public.team_feed_reactions
for insert to authenticated
with check (
  public.is_smc_member()
  and user_id = auth.uid()
);

create policy "SMC members can update own reactions"
on public.team_feed_reactions
for update to authenticated
using (
  public.is_smc_member()
  and user_id = auth.uid()
)
with check (
  public.is_smc_member()
  and user_id = auth.uid()
);

create policy "SMC members can delete own reactions"
on public.team_feed_reactions
for delete to authenticated
using (
  public.is_smc_member()
  and user_id = auth.uid()
);


-- EXERCISE DEMO LIBRARY

create policy "SMC members can view exercise demos"
on public.exercise_demo_videos
for select to authenticated
using (public.is_smc_member());

create policy "SMC coaches can manage exercise demos"
on public.exercise_demo_videos
for all to authenticated
using (public.is_smc_coach())
with check (public.is_smc_coach());


-- COACHING ENQUIRIES

create policy "SMC coaches can view coaching enquiries"
on public.coaching_enquiries
for select to authenticated
using (public.is_smc_coach());

create policy "SMC coaches can update coaching enquiries"
on public.coaching_enquiries
for update to authenticated
using (public.is_smc_coach())
with check (public.is_smc_coach());


-- ACHIEVEMENT DEFINITIONS
-- Available to legitimate coaching accounts.

create policy "Coaching members can view achievement definitions"
on public.achievement_definitions
for select to authenticated
using (public.has_coaching_access());


-- Restricted community display-name lookup.
-- Returns only names and IDs of current SMC athletes
-- who have participated in community comments.

create or replace function public.get_smc_community_names(
  p_user_ids uuid[]
)
returns table (
  user_id uuid,
  name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct
    c.user_id,
    c.name::text
  from public.clients c
  join public.smc_coaches sc
    on sc.user_id = c.coach_id
  join public.profiles p
    on p.id = sc.user_id
  where public.is_smc_member()
    and p.role = 'coach'
    and c.user_id = any(p_user_ids)
    and exists (
      select 1
      from public.team_feed_comments t
      where t.user_id = c.user_id
    );
$$;

revoke all on function
public.get_smc_community_names(uuid[])
from public, anon, authenticated;

grant execute on function
public.get_smc_community_names(uuid[])
to authenticated;


-- Remove anonymous access and dangerous table privileges.

revoke all privileges on table
  public.team_feed_posts,
  public.team_feed_comments,
  public.team_feed_reactions,
  public.exercise_demo_videos,
  public.coaching_enquiries,
  public.achievement_definitions,
  public.media_files,
  public.media_folders,
  public.media_upload_links,
  public.media_message_attachments
from public, anon;

revoke truncate, references, trigger on table
  public.team_feed_posts,
  public.team_feed_comments,
  public.team_feed_reactions,
  public.exercise_demo_videos,
  public.coaching_enquiries,
  public.achievement_definitions,
  public.media_files,
  public.media_folders,
  public.media_upload_links,
  public.media_message_attachments
from authenticated;

commit;