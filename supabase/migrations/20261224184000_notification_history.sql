BEGIN;

CREATE TABLE public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    actor_id uuid
        REFERENCES auth.users(id)
        ON DELETE SET NULL,

    category text NOT NULL,

    title text NOT NULL,

    body text NOT NULL DEFAULT '',

    url text,

    event_key text NOT NULL,

    created_at timestamptz NOT NULL DEFAULT now(),

    read_at timestamptz,

    push_status text NOT NULL DEFAULT 'pending',

    push_sent_count integer NOT NULL DEFAULT 0,

    push_failed_count integer NOT NULL DEFAULT 0,

    push_attempted_at timestamptz,

    CONSTRAINT notifications_category_check
        CHECK (
            category IN (
                'message',
                'community',
                'workout_completed',
                'checkin_submitted',
                'workout_feedback',
                'checkin_feedback',
                'programme_assigned',
                'programme_updated',
                'workout_reminder',
                'checkin_reminder',
                'general'
            )
        ),

    CONSTRAINT notifications_title_check
        CHECK (
            char_length(btrim(title)) BETWEEN 1 AND 160
        ),

    CONSTRAINT notifications_body_check
        CHECK (
            char_length(body) <= 1000
        ),

    CONSTRAINT notifications_event_key_check
        CHECK (
            char_length(btrim(event_key)) BETWEEN 1 AND 255
        ),

    CONSTRAINT notifications_url_check
        CHECK (
            url IS NULL
            OR (
                char_length(url) <= 1000
                AND left(url, 1) = '/'
                AND left(url, 2) <> '//'
                AND strpos(url, chr(92)) = 0
                AND url !~ '[[:cntrl:]]'
            )
        ),

    CONSTRAINT notifications_push_status_check
        CHECK (
            push_status IN (
                'pending',
                'processing',
                'sent',
                'partial',
                'failed',
                'skipped'
            )
        ),

    CONSTRAINT notifications_push_counts_check
        CHECK (
            push_sent_count >= 0
            AND push_failed_count >= 0
        ),

    CONSTRAINT notifications_unique_event
        UNIQUE (user_id, event_key)
);

CREATE INDEX notifications_user_history_idx
ON public.notifications (
    user_id,
    created_at DESC,
    id DESC
);

CREATE INDEX notifications_user_unread_idx
ON public.notifications (
    user_id,
    created_at DESC
)
WHERE read_at IS NULL;

ALTER TABLE public.notifications
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.notifications
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT
ON TABLE public.notifications
TO authenticated;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.notifications
TO service_role;

CREATE POLICY "Users read own notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
    user_id = (SELECT auth.uid())
);

CREATE OR REPLACE FUNCTION public.mark_notifications_read(
    p_notification_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid;
    v_updated integer;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorised'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.notifications
    SET read_at = now()
    WHERE user_id = v_user_id
      AND read_at IS NULL
      AND (
          p_notification_id IS NULL
          OR id = p_notification_id
      );

    GET DIAGNOSTICS v_updated = ROW_COUNT;

    RETURN v_updated;
END;
$$;

REVOKE ALL
ON FUNCTION public.mark_notifications_read(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.mark_notifications_read(uuid)
TO authenticated;

COMMIT;