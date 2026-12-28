CREATE OR REPLACE FUNCTION public.mark_notifications_read(
    p_notification_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_updated integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    UPDATE public.notifications
    SET read_at = now()
    WHERE user_id = v_user_id
      AND read_at IS NULL
      AND category <> 'message'
      AND (
          p_notification_id IS NULL
          OR id = p_notification_id
      );

    GET DIAGNOSTICS v_updated = ROW_COUNT;

    RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION
    public.mark_notifications_read(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.mark_notifications_read(uuid)
TO authenticated;