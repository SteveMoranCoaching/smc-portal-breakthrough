begin;

revoke truncate, references, trigger
on table
  public.client_daily_metrics,
  public.client_weekly_session_schedule,
  public.progress_photos,
  public.video_feedback,
  public.programmes_admin,
  public.programmes_with_names
from public, anon, authenticated;

revoke select
on table public.workout_logs
from public, anon;

revoke all privileges
on table public.video_feedback
from public, anon, authenticated;

commit;