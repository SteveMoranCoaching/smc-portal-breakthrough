begin;

create or replace function public.protect_exercise_video()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    if current_setting('role', true)
      in ('postgres', 'service_role', 'supabase_admin')
    then
      return new;
    end if;

    raise exception 'Unauthorised video operation'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then

    if new.user_id is distinct from auth.uid()
      or not public.is_coaching_athlete()
    then
      raise exception 'Invalid video owner'
        using errcode = '42501';
    end if;

    if new.feedback is not null
      or new.reviewed is true
      or new.feedback_read is true
    then
      raise exception 'Invalid initial feedback state'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.programmes p
      join public.programme_sessions s
        on s.programme_id = p.id
      where p.id = new.programme_id
        and s.id = new.session_id
        and p.user_id = auth.uid()
    ) then
      raise exception 'Invalid programme or session'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'exercise-videos'
        and o.name = new.video_path
        and o.owner_id = auth.uid()::text
        and split_part(o.name, '/', 1) =
          auth.uid()::text
    ) then
      raise exception 'Invalid video file'
        using errcode = '42501';
    end if;

    new.reviewed := false;
    new.feedback_read := false;
    new.created_at := now();

    return new;
  end if;

  if public.is_assigned_coach(old.user_id) then

    if (
      to_jsonb(new) -
      array['feedback', 'reviewed', 'feedback_read']
    ) is distinct from (
      to_jsonb(old) -
      array['feedback', 'reviewed', 'feedback_read']
    ) then
      raise exception 'Video metadata is immutable'
        using errcode = '42501';
    end if;

    if new.feedback is distinct from old.feedback
      or (
        new.reviewed is true
        and old.reviewed is distinct from true
      )
    then
      new.feedback_read := false;
    end if;

    return new;
  end if;

  if old.user_id = auth.uid()
    and public.is_coaching_athlete()
  then

    if (
      to_jsonb(new) - 'feedback_read'
    ) is distinct from (
      to_jsonb(old) - 'feedback_read'
    ) or new.feedback_read is distinct from true
    then
      raise exception 'Athletes may only acknowledge feedback'
        using errcode = '42501';
    end if;

    return new;
  end if;

  raise exception 'Unauthorised video operation'
    using errcode = '42501';
end;
$$;

revoke all on function public.protect_exercise_video()
from public, anon, authenticated;

drop trigger if exists protect_exercise_video
on public.exercise_videos;

create trigger protect_exercise_video
before insert or update
on public.exercise_videos
for each row
execute function public.protect_exercise_video();

commit;