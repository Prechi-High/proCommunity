-- Ownership is checked once on the routine row and every later read is scoped to
-- it, so the function runs as definer. Under RLS, a cached generic plan re-ran the
-- policy subqueries for each inlined copy of the per-day CTEs and could exceed the
-- authenticated statement_timeout.
CREATE OR REPLACE FUNCTION public.get_routine_progress(p_routine_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_r public.routines%ROWTYPE;
  v_tz text;
  v_start date;
  v_end date;
  v_today date;
  v_stop date;
  v_last date;
  v_first date;
  v_result jsonb;
BEGIN
  SELECT * INTO v_r FROM public.routines WHERE id = p_routine_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Routine not found'; END IF;
  v_tz := public.safe_timezone(v_r.timezone);

  v_start := (coalesce(v_r.start_at, v_r.created_at) AT TIME ZONE v_tz)::date;
  v_today := (now() AT TIME ZONE v_tz)::date;
  v_end := (v_r.planned_end_at AT TIME ZONE v_tz)::date;
  v_stop := (v_r.completed_at AT TIME ZONE v_tz)::date;
  v_last := coalesce(v_end, greatest(coalesce(v_stop, v_today), v_start));
  IF v_stop IS NOT NULL AND v_stop < v_last THEN v_last := greatest(v_stop, v_start); END IF;
  v_first := greatest(v_start, v_last - 365);

  WITH days AS MATERIALIZED (
    SELECT d::date AS day, (d::date - v_start) + 1 AS day_no
    FROM generate_series(v_first::timestamp, v_last::timestamp, interval '1 day') d
  ),
  expected AS MATERIALIZED (
    SELECT days.day,
      CASE WHEN EXISTS (
        SELECT 1 FROM public.routine_pauses pz
        WHERE pz.routine_id = v_r.id
          AND (pz.paused_at AT TIME ZONE v_tz)::date <= days.day
          AND (pz.resumed_at IS NULL OR (pz.resumed_at AT TIME ZONE v_tz)::date > days.day)
      ) THEN -1
      ELSE (
        SELECT count(*)::int FROM public.routine_sections s
        WHERE s.routine_id = v_r.id AND EXISTS (
          SELECT 1 FROM public.routine_products rp
          JOIN public.routine_categories rc ON rc.id = rp.routine_category_id
          WHERE rp.routine_id = v_r.id AND rp.status IN ('planned', 'active') AND rp.required
            AND (rc.section_id IS NULL OR rc.section_id = s.id OR rp.frequency_type = 'twice_daily')
            AND CASE rp.frequency_type
              WHEN 'interval' THEN (days.day - v_start) % greatest(coalesce(rp.interval_days, 1), 1) = 0
              WHEN 'weekly' THEN coalesce(cardinality(rp.weekdays), 0) = 0
                OR extract(dow FROM days.day)::int = ANY (rp.weekdays::int[])
              ELSE true
            END
        )
      ) END AS n
    FROM days
  ),
  done AS MATERIALIZED (
    SELECT rs.session_date AS day, count(DISTINCT coalesce(rs.section_id, rs.id))::int AS n
    FROM public.routine_sessions rs
    WHERE rs.routine_id = v_r.id AND rs.status = 'completed'
      AND EXISTS (SELECT 1 FROM public.routine_session_items i WHERE i.session_id = rs.id AND i.state = 'completed')
    GROUP BY rs.session_date
  ),
  rows AS MATERIALIZED (
    SELECT days.day, days.day_no,
      -- Sessions finished on the day a routine was paused still count.
      CASE WHEN e.n < 0 THEN coalesce(done.n, 0) ELSE e.n END AS expected,
      coalesce(done.n, 0) AS completed,
      CASE
        WHEN days.day > v_today THEN 'upcoming'
        WHEN e.n < 0 AND coalesce(done.n, 0) = 0 THEN 'paused'
        WHEN greatest(e.n, 0) = 0 THEN CASE WHEN coalesce(done.n, 0) > 0 THEN 'done' ELSE 'rest' END
        WHEN coalesce(done.n, 0) >= e.n THEN 'done'
        WHEN days.day = v_today THEN 'current'
        WHEN coalesce(done.n, 0) > 0 THEN 'partial'
        ELSE 'missed'
      END AS state,
      (SELECT count(*)::int FROM public.routine_progress_photos ph
        WHERE ph.routine_id = v_r.id AND ph.user_id = v_r.user_id AND (ph.captured_at AT TIME ZONE v_tz)::date = days.day) AS photos,
      (SELECT l.note FROM public.routine_day_logs l WHERE l.routine_id = v_r.id AND l.user_id = v_r.user_id AND l.log_date = days.day) AS note
    FROM days
    JOIN expected e ON e.day = days.day
    LEFT JOIN done ON done.day = days.day
  )
  SELECT jsonb_build_object(
    'startDate', v_start,
    'endDate', v_end,
    'today', v_today,
    'totalDays', CASE WHEN v_end IS NULL THEN NULL ELSE (v_end - v_start) + 1 END,
    'currentDay', greatest(1, least(coalesce(v_stop, v_today), coalesce(v_end, v_today)) - v_start + 1),
    'expectedSessions', coalesce(sum(expected), 0),
    'completedSessions', coalesce(sum(least(completed, expected)), 0),
    'percent', CASE WHEN coalesce(sum(expected), 0) = 0 THEN 0
      ELSE round(100.0 * sum(least(completed, expected)) / sum(expected))::int END,
    'days', coalesce(jsonb_agg(jsonb_build_object(
      'date', day, 'day', day_no, 'expected', expected, 'completed', completed,
      'state', state, 'photos', photos, 'note', note
    ) ORDER BY day), '[]'::jsonb)
  ) INTO v_result
  FROM rows;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_routine_progress(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_routine_progress(uuid) TO authenticated, service_role;
