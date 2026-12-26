-- Routine lifecycle on the existing routine tables: goals, circle source
-- references, controlled state transitions, atomic creation/switching, calendar
-- progress and daily notes. Existing statuses keep their names: draft is
-- "planned" and stopped is "ended" in the product.

ALTER TABLE public.routines
  ADD COLUMN IF NOT EXISTS goal text,
  ADD COLUMN IF NOT EXISTS goal_label text,
  ADD COLUMN IF NOT EXISTS source_circle_id uuid REFERENCES public.circles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_circle_routine_id uuid REFERENCES public.circle_routines(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_activity_id uuid REFERENCES public.circle_activities(id) ON DELETE SET NULL;

ALTER TABLE public.routines DROP CONSTRAINT IF EXISTS routines_status_check;
ALTER TABLE public.routines ADD CONSTRAINT routines_status_check
  CHECK (status IN ('draft', 'active', 'paused', 'completed', 'stopped', 'archived'));

CREATE UNIQUE INDEX IF NOT EXISTS routines_one_open_copy_per_program
  ON public.routines (user_id, source_circle_routine_id)
  WHERE source_circle_routine_id IS NOT NULL AND status IN ('draft', 'active', 'paused');

CREATE INDEX IF NOT EXISTS routines_source_program_idx
  ON public.routines (source_circle_routine_id)
  WHERE source_circle_routine_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_routine_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'Routine ownership cannot change';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'draft' AND NEW.status IN ('active', 'stopped'))
    OR (OLD.status = 'active' AND NEW.status IN ('paused', 'completed', 'stopped'))
    OR (OLD.status = 'paused' AND NEW.status IN ('active', 'stopped'))
    OR (OLD.status IN ('completed', 'stopped') AND NEW.status = 'archived')
  ) THEN
    RAISE EXCEPTION 'A % routine cannot become %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS routines_transition_guard ON public.routines;
CREATE TRIGGER routines_transition_guard
BEFORE UPDATE ON public.routines
FOR EACH ROW EXECUTE FUNCTION public.guard_routine_transition();

CREATE TABLE IF NOT EXISTS public.routine_day_logs (
  routine_id uuid NOT NULL REFERENCES public.routines(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (routine_id, log_date)
);
CREATE INDEX IF NOT EXISTS routine_day_logs_user_idx ON public.routine_day_logs (user_id);
ALTER TABLE public.routine_day_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS routine_day_logs_owner ON public.routine_day_logs;
CREATE POLICY routine_day_logs_owner ON public.routine_day_logs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS routine_progress_photos_owner ON public.routine_progress_photos;
CREATE POLICY routine_progress_photos_owner ON public.routine_progress_photos
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_id AND r.user_id = (SELECT auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- State changes: start, pause, resume, complete, end, archive.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_routine_state(
  p_routine_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_r public.routines%ROWTYPE;
  v_next text;
  v_day integer;
BEGIN
  SELECT * INTO v_r FROM public.routines WHERE id = p_routine_id AND user_id = v_uid FOR UPDATE;
  IF v_uid IS NULL OR NOT FOUND THEN
    RAISE EXCEPTION 'Routine not found';
  END IF;

  v_next := CASE p_action
    WHEN 'start' THEN 'active'
    WHEN 'pause' THEN 'paused'
    WHEN 'resume' THEN 'active'
    WHEN 'complete' THEN 'completed'
    WHEN 'end' THEN 'stopped'
    WHEN 'archive' THEN 'archived'
  END;
  IF v_next IS NULL THEN
    RAISE EXCEPTION 'Unknown routine action';
  END IF;
  IF (p_action = 'start' AND v_r.status <> 'draft') OR (p_action = 'resume' AND v_r.status <> 'paused') THEN
    RAISE EXCEPTION 'A % routine cannot %', v_r.status, p_action;
  END IF;
  IF v_r.status = v_next THEN
    RETURN v_next;
  END IF;

  v_day := greatest(1, floor(extract(epoch FROM now() - coalesce(v_r.start_at, v_r.created_at)) / 86400)::int + 1);

  UPDATE public.routines
  SET status = v_next,
      start_at = CASE WHEN p_action = 'start' THEN now() ELSE start_at END,
      planned_end_at = CASE
        WHEN p_action = 'start' AND planned_end_at IS NOT NULL AND start_at IS NOT NULL
        THEN now() + (planned_end_at - start_at)
        ELSE planned_end_at END,
      completed_at = CASE WHEN v_next IN ('completed', 'stopped') THEN now() ELSE completed_at END,
      updated_at = now()
  WHERE id = v_r.id;

  IF p_action = 'pause' THEN
    INSERT INTO public.routine_pauses (routine_id, paused_at, reason) VALUES (v_r.id, now(), left(p_reason, 300));
  ELSIF p_action IN ('resume', 'complete', 'end') THEN
    UPDATE public.routine_pauses SET resumed_at = now() WHERE routine_id = v_r.id AND resumed_at IS NULL;
  END IF;

  IF v_next IN ('completed', 'stopped') THEN
    UPDATE public.journey_routines SET detached_at = now() WHERE routine_id = v_r.id AND detached_at IS NULL;
  END IF;

  INSERT INTO public.routine_timeline_events (routine_id, event_type, event_at, routine_day, title, description)
  VALUES (
    v_r.id,
    CASE p_action WHEN 'start' THEN 'started' WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'resumed'
      WHEN 'complete' THEN 'completed' WHEN 'end' THEN 'stopped' ELSE 'archived' END,
    now(),
    v_day,
    'Routine ' || CASE p_action WHEN 'start' THEN 'started' WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'resumed'
      WHEN 'complete' THEN 'completed' WHEN 'end' THEN 'ended' ELSE 'archived' END,
    nullif(left(p_reason, 300), '')
  );

  RETURN v_next;
END;
$$;

-- Pause or end the current routine and continue with another one in a single
-- transaction. A journey link on the current routine moves to the next one.
CREATE OR REPLACE FUNCTION public.switch_routine(
  p_current_id uuid,
  p_next_id uuid,
  p_current_action text DEFAULT 'pause'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_next public.routines%ROWTYPE;
  v_current public.routines%ROWTYPE;
  v_journey uuid;
BEGIN
  IF p_current_action NOT IN ('pause', 'end') THEN
    RAISE EXCEPTION 'Choose to pause or end the current routine';
  END IF;
  IF p_current_id = p_next_id THEN
    RAISE EXCEPTION 'Choose a different routine';
  END IF;
  SELECT * INTO v_current FROM public.routines WHERE id = p_current_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Routine not found'; END IF;
  SELECT * INTO v_next FROM public.routines WHERE id = p_next_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Routine not found'; END IF;
  IF v_next.status NOT IN ('draft', 'paused', 'active') THEN
    RAISE EXCEPTION 'That routine has finished';
  END IF;

  SELECT journey_id INTO v_journey
  FROM public.journey_routines WHERE routine_id = p_current_id AND detached_at IS NULL;

  IF v_current.status IN ('active', 'paused') OR (v_current.status = 'draft' AND p_current_action = 'end') THEN
    PERFORM public.set_routine_state(
      p_current_id,
      CASE WHEN p_current_action = 'end' THEN 'end' ELSE 'pause' END,
      'Switched routine'
    );
  END IF;

  IF v_next.status = 'draft' THEN
    PERFORM public.set_routine_state(p_next_id, 'start');
  ELSIF v_next.status = 'paused' THEN
    PERFORM public.set_routine_state(p_next_id, 'resume');
  END IF;

  IF v_journey IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.journey_routines WHERE routine_id = p_next_id AND detached_at IS NULL
  ) THEN
    UPDATE public.journey_routines SET detached_at = now() WHERE journey_id = v_journey AND detached_at IS NULL;
    INSERT INTO public.journey_routines (journey_id, routine_id, sequence_no, attach_reason)
    SELECT v_journey, p_next_id, coalesce(max(sequence_no), 0) + 1, 'switched'
    FROM public.journey_routines WHERE journey_id = v_journey;
    UPDATE public.routines SET journey_id = v_journey WHERE id = p_next_id;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic creation of a personal routine (custom or copied from a circle).
-- The circle program is only referenced; it is never modified.
-- ---------------------------------------------------------------------------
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
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_tz) THEN v_tz := 'UTC'; END IF;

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

-- ---------------------------------------------------------------------------
-- Calendar progress computed from the schedule and completed sessions.
-- Runs as the caller, so RLS limits it to the owner.
-- ---------------------------------------------------------------------------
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
  SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_r.timezone) THEN v_r.timezone ELSE 'UTC' END INTO v_tz;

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
      greatest(e.n, 0) AS expected,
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

-- ---------------------------------------------------------------------------
-- Participant counts for circle programs. Members cannot read each other's
-- participation rows or routines, so only totals are exposed.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_circle_program_counts(p_circle_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'journeys', coalesce((
      SELECT jsonb_object_agg(j.id, (
        SELECT count(DISTINCT p.user_id) FROM public.circle_journey_participations p
        WHERE p.circle_journey_id = j.id AND p.status = 'active'
      ))
      FROM public.circle_journeys j
      WHERE j.circle_id = p_circle_id AND public.circle_program_readable(j.circle_id, j.status)
    ), '{}'::jsonb),
    'routines', coalesce((
      SELECT jsonb_object_agg(r.id, (
        SELECT count(DISTINCT x.user_id) FROM public.routines x
        WHERE x.source_circle_routine_id = r.id AND x.status IN ('active', 'paused', 'completed')
      ))
      FROM public.circle_routines r
      WHERE r.circle_id = p_circle_id AND public.circle_program_readable(r.circle_id, r.status)
    ), '{}'::jsonb)
  );
$$;

-- A journey that requires a routine cannot be joined without choosing one.
CREATE OR REPLACE FUNCTION public.join_circle_journey_program(
  p_circle_journey_id uuid,
  p_circle_routine_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_journey public.circle_journeys%ROWTYPE;
  v_personal uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_journey FROM public.circle_journeys WHERE id = p_circle_journey_id;
  IF NOT FOUND OR v_journey.status NOT IN ('scheduled', 'active') THEN
    RAISE EXCEPTION 'Journey is not open';
  END IF;
  IF v_journey.end_at IS NOT NULL AND v_journey.end_at < now() THEN
    RAISE EXCEPTION 'This journey has ended';
  END IF;
  IF NOT public.circle_is_active_member(v_journey.circle_id) THEN
    RAISE EXCEPTION 'Join the circle first';
  END IF;
  IF p_circle_routine_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_journey_routines
    WHERE circle_journey_id = v_journey.id AND circle_routine_id = p_circle_routine_id
  ) AND p_circle_routine_id IS DISTINCT FROM v_journey.linked_circle_routine_id THEN
    RAISE EXCEPTION 'That routine is not part of this journey';
  END IF;

  SELECT p.journey_id INTO v_personal
  FROM public.circle_journey_participations p
  JOIN public.journeys j ON j.id = p.journey_id AND j.status = 'active'
  WHERE p.circle_journey_id = v_journey.id AND p.user_id = v_uid AND p.status = 'active'
  LIMIT 1;
  IF v_personal IS NOT NULL THEN
    RETURN v_personal;
  END IF;

  IF v_journey.routine_policy = 'required' AND p_circle_routine_id IS NULL
    AND (v_journey.linked_circle_routine_id IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.circle_journey_routines WHERE circle_journey_id = v_journey.id
    ))
  THEN
    RAISE EXCEPTION 'This journey requires one of its routines';
  END IF;

  UPDATE public.circle_journey_participations
  SET status = 'ended', left_at = now(), updated_at = now()
  WHERE circle_journey_id = v_journey.id AND user_id = v_uid AND status = 'active';

  INSERT INTO public.journeys (user_id, title, description, focus, target_type, target_value, target_end_at, status, circle_id, circle_journey_id, visibility)
  VALUES (
    v_uid,
    v_journey.title,
    coalesce(v_journey.goal, v_journey.description),
    coalesce(v_journey.focus, '[]'::jsonb),
    CASE WHEN v_journey.target_type IN ('weeks', 'date', 'none') THEN v_journey.target_type ELSE 'none' END,
    v_journey.target_value,
    v_journey.end_at,
    'active',
    v_journey.circle_id,
    v_journey.id,
    'circle'
  )
  RETURNING id INTO v_personal;

  INSERT INTO public.circle_journey_participations (circle_journey_id, user_id, journey_id, status, joined_at, metadata)
  VALUES (v_journey.id, v_uid, v_personal, 'active', now(), jsonb_build_object('circle_routine_id', p_circle_routine_id));

  RETURN v_personal;
END;
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.set_routine_state(uuid, text, text)',
    'public.switch_routine(uuid, uuid, text)',
    'public.create_personal_routine(jsonb)',
    'public.get_routine_progress(uuid)',
    'public.get_circle_program_counts(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END;
$$;
