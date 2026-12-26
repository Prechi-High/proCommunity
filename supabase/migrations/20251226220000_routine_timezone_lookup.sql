-- Scanning pg_timezone_names reads every zone file from disk and can exceed the
-- 8s authenticated statement_timeout on a cold cache.
CREATE OR REPLACE FUNCTION public.safe_timezone(p_tz text)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF coalesce(p_tz, '') = '' THEN RETURN 'UTC'; END IF;
  PERFORM now() AT TIME ZONE p_tz;
  RETURN p_tz;
EXCEPTION WHEN invalid_parameter_value THEN
  RETURN 'UTC';
END;
$$;

REVOKE ALL ON FUNCTION public.safe_timezone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.safe_timezone(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_personal_routine(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := left(btrim(coalesce(p->>'name', '')), 120);
  v_tz text := coalesce(nullif(p->>'timezone', ''), 'UTC');
  v_type text := CASE WHEN p->>'routineType' = 'ongoing' THEN 'ongoing' ELSE 'time_based' END;
  v_days integer := coalesce((p->>'durationDays')::int, 30);
  v_start_date date;
  v_today date;
  v_start timestamptz;
  v_status text;
  v_end timestamptz;
  v_source uuid := nullif(p->>'sourceCircleRoutineId', '')::uuid;
  v_activity uuid := nullif(p->>'sourceActivityId', '')::uuid;
  v_circle_journey uuid := nullif(p->>'circleJourneyId', '')::uuid;
  v_journey uuid := nullif(p->>'journeyId', '')::uuid;
  v_program public.circle_routines%ROWTYPE;
  v_circle uuid;
  v_routine uuid;
  v_morning uuid;
  v_night uuid;
  v_products jsonb := coalesce(p->'products', '[]'::jsonb);
  v_item jsonb;
  v_times text[];
  v_shelf record;
  v_category uuid;
  v_section uuid;
  v_routine_category uuid;
  v_routine_product uuid;
  v_container record;
  v_frequency text;
  v_interval integer;
  v_weekdays smallint[];
  v_order integer := 0;
  v_seen uuid[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF v_name = '' THEN RAISE EXCEPTION 'Give your routine a name'; END IF;
  IF jsonb_typeof(v_products) <> 'array' OR jsonb_array_length(v_products) = 0 THEN
    RAISE EXCEPTION 'Add at least one product from your Shelf';
  END IF;
  IF jsonb_array_length(v_products) > 20 THEN RAISE EXCEPTION 'A routine can hold up to 20 products'; END IF;
  IF v_days < 1 OR v_days > 365 THEN RAISE EXCEPTION 'Duration must be between 1 and 365 days'; END IF;
  v_tz := public.safe_timezone(v_tz);

  v_today := (now() AT TIME ZONE v_tz)::date;
  v_start_date := greatest(coalesce(nullif(p->>'startDate', '')::date, v_today), v_today);
  IF v_start_date > v_today THEN
    v_status := 'draft';
    v_start := v_start_date::timestamp AT TIME ZONE v_tz;
  ELSE
    v_status := 'active';
    v_start := now();
  END IF;
  v_end := CASE WHEN v_type = 'time_based' THEN v_start + make_interval(days => v_days - 1) END;

  IF v_source IS NOT NULL THEN
    SELECT * INTO v_program FROM public.circle_routines WHERE id = v_source;
    IF NOT FOUND OR NOT public.circle_program_readable(v_program.circle_id, v_program.status) THEN
      RAISE EXCEPTION 'That circle routine is no longer available';
    END IF;
    IF v_program.status NOT IN ('scheduled', 'active') THEN
      RAISE EXCEPTION 'That circle routine is not open right now';
    END IF;
    IF NOT public.circle_is_active_member(v_program.circle_id) THEN
      RAISE EXCEPTION 'Join the circle to use this routine';
    END IF;
    v_circle := v_program.circle_id;
    IF EXISTS (
      SELECT 1 FROM public.routines
      WHERE user_id = v_uid AND source_circle_routine_id = v_source AND status IN ('draft', 'active', 'paused')
    ) THEN
      RAISE EXCEPTION 'DUPLICATE_ACTIVE: You are already tracking this circle routine';
    END IF;
  END IF;

  IF v_activity IS NOT NULL THEN
    SELECT circle_id INTO v_circle FROM public.circle_activities
    WHERE id = v_activity AND status IN ('scheduled', 'active');
    IF v_circle IS NULL OR NOT public.circle_is_active_member(v_circle) THEN
      RAISE EXCEPTION 'Join the circle to use this routine';
    END IF;
  END IF;

  IF v_circle_journey IS NOT NULL THEN
    v_journey := public.join_circle_journey_program(v_circle_journey, v_source);
    SELECT circle_id INTO v_circle FROM public.circle_journeys WHERE id = v_circle_journey;
  END IF;

  IF v_journey IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.journeys WHERE id = v_journey AND user_id = v_uid AND status = 'active') THEN
      RAISE EXCEPTION 'That journey is not available';
    END IF;
    IF EXISTS (SELECT 1 FROM public.journey_routines WHERE journey_id = v_journey AND detached_at IS NULL) THEN
      IF coalesce((p->>'replaceJourneyRoutine')::boolean, false) THEN
        UPDATE public.journey_routines SET detached_at = now() WHERE journey_id = v_journey AND detached_at IS NULL;
      ELSE
        RAISE EXCEPTION 'DUPLICATE_ACTIVE: This journey already has an active routine';
      END IF;
    END IF;
  END IF;

  INSERT INTO public.routines (
    user_id, name, domain, goal_type, routine_type, status, start_at, planned_end_at, visibility,
    timezone, goal, goal_label, source_circle_id, source_circle_routine_id, source_activity_id, journey_id
  )
  VALUES (
    v_uid, v_name, coalesce(nullif(p->>'domain', ''), 'Skincare'), 'personal', v_type, v_status, v_start, v_end,
    'private', v_tz, left(p->>'goal', 60), left(p->>'goalLabel', 120), v_circle, v_source, v_activity, v_journey
  )
  RETURNING id INTO v_routine;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_products) e WHERE e->'times' ? 'morning') THEN
    INSERT INTO public.routine_sections (routine_id, name, section_type, sort_order, start_time, end_time)
    VALUES (v_routine, 'Morning', 'morning', 0, '05:00', '12:00') RETURNING id INTO v_morning;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_products) e WHERE e->'times' ? 'night') THEN
    INSERT INTO public.routine_sections (routine_id, name, section_type, sort_order, start_time, end_time)
    VALUES (v_routine, 'Night', 'night', 1, '18:00', '23:59') RETURNING id INTO v_night;
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(v_products) WITH ORDINALITY AS t(value, n)
    ORDER BY coalesce((value->>'sortOrder')::int, n::int)
  LOOP
    SELECT array_agg(x) INTO v_times
    FROM jsonb_array_elements_text(coalesce(v_item->'times', '[]'::jsonb)) x
    WHERE x IN ('morning', 'night');
    IF v_times IS NULL THEN RAISE EXCEPTION 'Pick morning, night or both for every product'; END IF;

    SELECT s.id, s.variant_id, coalesce(s.category_id, pr.default_category_id) AS category_id
    INTO v_shelf
    FROM public.shelf_items s
    JOIN public.product_variants pv ON pv.id = s.variant_id
    JOIN public.products pr ON pr.id = pv.product_id
    WHERE s.id = (v_item->>'shelfItemId')::uuid AND s.user_id = v_uid AND s.status = 'active';
    IF NOT FOUND THEN RAISE EXCEPTION 'A selected product is no longer on your Shelf'; END IF;
    IF v_shelf.variant_id = ANY (v_seen) THEN RAISE EXCEPTION 'The same product is listed twice'; END IF;
    v_seen := v_seen || v_shelf.variant_id;

    v_category := v_shelf.category_id;
    IF v_category IS NULL THEN
      SELECT id INTO v_category FROM public.product_categories WHERE name = 'Other' LIMIT 1;
    END IF;

    v_weekdays := NULL;
    v_interval := NULL;
    CASE coalesce(v_item->>'frequency', 'daily')
      WHEN 'daily' THEN v_frequency := 'daily';
      WHEN 'every_other_day' THEN v_frequency := 'interval'; v_interval := 2;
      WHEN 'custom' THEN
        v_frequency := 'interval';
        v_interval := coalesce((v_item->>'intervalDays')::int, 0);
        IF v_interval < 1 OR v_interval > 30 THEN RAISE EXCEPTION 'Repeat every 1 to 30 days'; END IF;
      WHEN 'specific_days' THEN
        v_frequency := 'weekly';
        SELECT array_agg(DISTINCT x::smallint) INTO v_weekdays
        FROM jsonb_array_elements_text(coalesce(v_item->'weekdays', '[]'::jsonb)) x
        WHERE x::int BETWEEN 0 AND 6;
        IF v_weekdays IS NULL THEN RAISE EXCEPTION 'Choose at least one day'; END IF;
      ELSE RAISE EXCEPTION 'Unknown frequency';
    END CASE;

    -- A product used both morning and night has no fixed section, so it is due in each.
    v_section := CASE
      WHEN cardinality(v_times) = 2 THEN NULL
      WHEN v_times[1] = 'morning' THEN v_morning
      ELSE v_night
    END;

    SELECT id INTO v_routine_category FROM public.routine_categories
    WHERE routine_id = v_routine AND category_id = v_category AND section_id IS NOT DISTINCT FROM v_section
    LIMIT 1;
    IF v_routine_category IS NULL THEN
      INSERT INTO public.routine_categories (routine_id, category_id, display_name, sort_order, section_id)
      SELECT v_routine, v_category, name, v_order, v_section FROM public.product_categories WHERE id = v_category
      RETURNING id INTO v_routine_category;
    END IF;

    INSERT INTO public.routine_products (
      routine_id, routine_category_id, shelf_item_id, variant_id, introduced_at, status,
      frequency_type, interval_days, weekdays, custom_schedule, required, sort_order
    )
    VALUES (
      v_routine, v_routine_category, v_shelf.id, v_shelf.variant_id, v_start, 'active',
      v_frequency, v_interval, v_weekdays,
      jsonb_build_object('times', to_jsonb(v_times), 'note', left(v_item->>'note', 280)),
      true, v_order
    )
    RETURNING id INTO v_routine_product;

    SELECT id, remaining_percent INTO v_container FROM public.product_containers
    WHERE shelf_item_id = v_shelf.id AND user_id = v_uid AND status = 'active'
    ORDER BY container_number DESC LIMIT 1;
    IF v_container.id IS NULL THEN
      INSERT INTO public.product_containers (shelf_item_id, user_id, container_number, status, remaining_percent, source)
      VALUES (v_shelf.id, v_uid, 1, 'active', 100, 'initial')
      RETURNING id, remaining_percent INTO v_container;
    END IF;
    INSERT INTO public.routine_product_containers (routine_product_id, container_id, start_percent)
    VALUES (v_routine_product, v_container.id, coalesce(v_container.remaining_percent, 100));
    INSERT INTO public.routine_product_events (routine_product_id, event_type, container_id, occurred_at)
    VALUES (v_routine_product, 'introduced', v_container.id, now());

    v_order := v_order + 1;
  END LOOP;

  INSERT INTO public.routine_timeline_events (routine_id, event_type, event_at, routine_day, title, description)
  VALUES (v_routine, CASE WHEN v_status = 'active' THEN 'started' ELSE 'planned' END, now(), 1,
    CASE WHEN v_status = 'active' THEN 'Day 1 started' ELSE 'Routine planned' END, v_name);

  INSERT INTO public.routine_milestones (routine_id, milestone_type, threshold_value, title, status)
  SELECT v_routine, 'day', n, 'Day ' || n, 'pending'
  FROM unnest(ARRAY[1, 3, 7, 14, 21, 30, 45, 60, 66, 90, 120, 180, 365]) n
  WHERE v_type = 'ongoing' OR n <= v_days;

  INSERT INTO public.routine_notifications (user_id, routine_id, notification_type, enabled)
  SELECT v_uid, v_routine, t, true
  FROM unnest(ARRAY['routine_reminder', 'missed_session', 'low_product', 'milestone', 'circle']) t;

  IF v_journey IS NOT NULL THEN
    INSERT INTO public.journey_routines (journey_id, routine_id, sequence_no, attach_reason)
    SELECT v_journey, v_routine, coalesce(max(sequence_no), 0) + 1, 'created_with_routine'
    FROM public.journey_routines WHERE journey_id = v_journey;
  END IF;

  IF v_activity IS NOT NULL THEN
    INSERT INTO public.circle_activity_members (activity_id, user_id, status)
    VALUES (v_activity, v_uid, 'active')
    ON CONFLICT (activity_id, user_id) DO UPDATE SET status = 'active';
  END IF;

  RETURN v_routine;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_routine_progress(p_routine_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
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

  WITH days AS (
    SELECT d::date AS day, (d::date - v_start) + 1 AS day_no
    FROM generate_series(v_first::timestamp, v_last::timestamp, interval '1 day') d
  ),
  expected AS (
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
  done AS (
    SELECT rs.session_date AS day, count(DISTINCT coalesce(rs.section_id, rs.id))::int AS n
    FROM public.routine_sessions rs
    WHERE rs.routine_id = v_r.id AND rs.status = 'completed'
      AND EXISTS (SELECT 1 FROM public.routine_session_items i WHERE i.session_id = rs.id AND i.state = 'completed')
    GROUP BY rs.session_date
  ),
  rows AS (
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
        WHERE ph.routine_id = v_r.id AND (ph.captured_at AT TIME ZONE v_tz)::date = days.day) AS photos,
      (SELECT l.note FROM public.routine_day_logs l WHERE l.routine_id = v_r.id AND l.log_date = days.day) AS note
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
