BEGIN READ ONLY;

SET LOCAL TIME ZONE 'UTC';

WITH workout_groups AS (
  SELECT
    user_id,
    programme_id,
    session_id,
    lower(trim(exercise_name)) AS exercise_key
  FROM public.workout_logs
  WHERE user_id IS NOT NULL
    AND programme_id IS NOT NULL
    AND session_id IS NOT NULL
    AND exercise_name IS NOT NULL
  GROUP BY
    user_id,
    programme_id,
    session_id,
    lower(trim(exercise_name))
  HAVING COUNT(*) > 1
),
completion_groups AS (
  SELECT
    user_id,
    programme_id,
    session_id
  FROM public.session_completions
  WHERE user_id IS NOT NULL
    AND programme_id IS NOT NULL
    AND session_id IS NOT NULL
  GROUP BY
    user_id,
    programme_id,
    session_id
  HAVING COUNT(*) > 1
),
workout_records AS (
  SELECT to_jsonb(w) AS record
  FROM public.workout_logs w
  JOIN workout_groups g
    ON g.user_id = w.user_id
    AND g.programme_id = w.programme_id
    AND g.session_id = w.session_id
    AND g.exercise_key =
      lower(trim(w.exercise_name))
),
completion_records AS (
  SELECT to_jsonb(s) AS record
  FROM public.session_completions s
  JOIN completion_groups g
    ON g.user_id = s.user_id
    AND g.programme_id = s.programme_id
    AND g.session_id = s.session_id
)
SELECT
  'Workout logs' AS record_type,
  (SELECT COUNT(*) FROM workout_groups)
    AS duplicate_groups,
  COUNT(*) AS conflicting_records,
  COUNT(*) -
    (SELECT COUNT(*) FROM workout_groups)
    AS excess_records,
  md5(
    string_agg(
      md5(record::text),
      '' ORDER BY md5(record::text)
    )
  ) AS fingerprint
FROM workout_records

UNION ALL

SELECT
  'Session completions',
  (SELECT COUNT(*) FROM completion_groups),
  COUNT(*),
  COUNT(*) -
    (SELECT COUNT(*) FROM completion_groups),
  md5(
    string_agg(
      md5(record::text),
      '' ORDER BY md5(record::text)
    )
  )
FROM completion_records;

ROLLBACK;