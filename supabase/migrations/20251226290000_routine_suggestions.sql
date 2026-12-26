-- Members can share a routine plan with a Circle question. Creators can suggest
-- a rearrangement. Only the routine owner can accept it. Progress photos and
-- day notes stay private.

CREATE TABLE IF NOT EXISTS public.routine_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  routine_id uuid NOT NULL REFERENCES public.routines(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES public.circle_content(id) ON DELETE CASCADE,
  circle_id uuid NOT NULL REFERENCES public.circles(id) ON DELETE CASCADE,
  from_user uuid NOT NULL REFERENCES auth.users(id),
  proposed jsonb NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

CREATE INDEX IF NOT EXISTS routine_suggestions_routine_idx
  ON public.routine_suggestions (routine_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS routine_suggestions_content_idx
  ON public.routine_suggestions (content_id, created_at DESC);

ALTER TABLE public.routine_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS routine_suggestions_read ON public.routine_suggestions;
CREATE POLICY routine_suggestions_read ON public.routine_suggestions
  FOR SELECT TO authenticated
  USING (
    from_user = auth.uid()
    OR EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_id AND r.user_id = auth.uid())
    OR public.circle_is_privileged(circle_id)
  );

REVOKE ALL ON public.routine_suggestions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.routine_suggestions TO authenticated;

CREATE OR REPLACE FUNCTION public.routine_plan_items(p_routine_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(item ORDER BY sort_order), '[]'::jsonb)
  FROM (
    SELECT
      rp.sort_order,
      jsonb_build_object(
        'shelfItemId', rp.shelf_item_id,
        'variantId', rp.variant_id,
        'name', coalesce(pr.canonical_name, 'Product'),
        'brand', coalesce(pr.brand_name, ''),
        'image', coalesce(pr.metadata->>'image_url', ''),
        'times', coalesce(rp.custom_schedule->'times', '[]'::jsonb),
        'frequency', CASE
          WHEN rp.frequency_type = 'weekly' THEN 'specific_days'
          WHEN rp.frequency_type = 'interval' AND rp.interval_days = 2 THEN 'every_other_day'
          WHEN rp.frequency_type = 'interval' THEN 'custom'
          ELSE 'daily'
        END,
        'weekdays', coalesce(to_jsonb(rp.weekdays), '[]'::jsonb),
        'intervalDays', coalesce(rp.interval_days, 3),
        'note', coalesce(rp.custom_schedule->>'note', '')
      ) AS item
    FROM public.routine_products rp
    LEFT JOIN public.product_variants pv ON pv.id = rp.variant_id
    LEFT JOIN public.products pr ON pr.id = pv.product_id
    WHERE rp.routine_id = p_routine_id
      AND rp.status IN ('planned', 'active')
  ) rows;
$$;

CREATE OR REPLACE FUNCTION public.apply_routine_plan(p_routine_id uuid, p_items jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_routine public.routines%ROWTYPE;
  v_item jsonb;
  v_times text[];
  v_shelf record;
  v_category uuid;
  v_section uuid;
  v_morning uuid;
  v_night uuid;
  v_routine_category uuid;
  v_existing uuid;
  v_container record;
  v_frequency text;
  v_interval integer;
  v_weekdays smallint[];
  v_order integer := 0;
  v_seen uuid[] := '{}';
  v_keep uuid[] := '{}';
BEGIN
  SELECT * INTO v_routine FROM public.routines WHERE id = p_routine_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Routine not found'; END IF;
  IF v_routine.status NOT IN ('draft', 'active', 'paused') THEN
    RAISE EXCEPTION 'This routine can no longer be changed';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Add at least one product from your Shelf';
  END IF;
  IF jsonb_array_length(p_items) > 20 THEN RAISE EXCEPTION 'A routine can hold up to 20 products'; END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) e WHERE e->'times' ? 'morning') THEN
    SELECT id INTO v_morning FROM public.routine_sections
    WHERE routine_id = p_routine_id AND section_type = 'morning' LIMIT 1;
    IF v_morning IS NULL THEN
      INSERT INTO public.routine_sections (routine_id, name, section_type, sort_order, start_time, end_time)
      VALUES (p_routine_id, 'Morning', 'morning', 0, '05:00', '12:00') RETURNING id INTO v_morning;
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) e WHERE e->'times' ? 'night') THEN
    SELECT id INTO v_night FROM public.routine_sections
    WHERE routine_id = p_routine_id AND section_type = 'night' LIMIT 1;
    IF v_night IS NULL THEN
      INSERT INTO public.routine_sections (routine_id, name, section_type, sort_order, start_time, end_time)
      VALUES (p_routine_id, 'Night', 'night', 1, '18:00', '23:59') RETURNING id INTO v_night;
    END IF;
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items) WITH ORDINALITY AS t(value, n)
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
    WHERE s.user_id = v_routine.user_id
      AND s.status = 'active'
      AND (
        (nullif(v_item->>'shelfItemId', '') IS NOT NULL AND s.id = (v_item->>'shelfItemId')::uuid)
        OR (nullif(v_item->>'variantId', '') IS NOT NULL AND s.variant_id = (v_item->>'variantId')::uuid)
      )
    ORDER BY CASE WHEN s.id = nullif(v_item->>'shelfItemId', '')::uuid THEN 0 ELSE 1 END
    LIMIT 1;

    IF NOT FOUND THEN
      IF nullif(v_item->>'variantId', '') IS NULL THEN
        RAISE EXCEPTION 'A selected product is no longer on your Shelf';
      END IF;
      SELECT pv.id AS variant_id, pr.default_category_id AS category_id
      INTO v_shelf
      FROM public.product_variants pv
      JOIN public.products pr ON pr.id = pv.product_id
      WHERE pv.id = (v_item->>'variantId')::uuid;
      IF NOT FOUND THEN RAISE EXCEPTION 'That product is not in the catalog'; END IF;
      INSERT INTO public.shelf_items (user_id, variant_id, category_id, status, verification_status, added_via)
      VALUES (v_routine.user_id, v_shelf.variant_id, v_shelf.category_id, 'active', 'user_confirmed', 'search')
      RETURNING id, variant_id, category_id INTO v_shelf;
    END IF;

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

    v_section := CASE
      WHEN cardinality(v_times) = 2 THEN NULL
      WHEN v_times[1] = 'morning' THEN v_morning
      ELSE v_night
    END;

    SELECT id INTO v_routine_category FROM public.routine_categories
    WHERE routine_id = p_routine_id AND category_id = v_category AND section_id IS NOT DISTINCT FROM v_section
    LIMIT 1;
    IF v_routine_category IS NULL THEN
      INSERT INTO public.routine_categories (routine_id, category_id, display_name, sort_order, section_id)
      SELECT p_routine_id, v_category, name, v_order, v_section FROM public.product_categories WHERE id = v_category
      RETURNING id INTO v_routine_category;
    END IF;

    SELECT id INTO v_existing FROM public.routine_products
    WHERE routine_id = p_routine_id AND shelf_item_id = v_shelf.id AND status IN ('planned', 'active')
    LIMIT 1;

    IF v_existing IS NULL THEN
      INSERT INTO public.routine_products (
        routine_id, routine_category_id, shelf_item_id, variant_id, introduced_at, status,
        frequency_type, interval_days, weekdays, custom_schedule, times_of_day, required, sort_order
      )
      VALUES (
        p_routine_id, v_routine_category, v_shelf.id, v_shelf.variant_id, now(), 'active',
        v_frequency, v_interval, v_weekdays,
        jsonb_build_object('times', to_jsonb(v_times), 'note', left(coalesce(v_item->>'note', ''), 280)),
        v_times, true, v_order
      )
      RETURNING id INTO v_existing;

      SELECT id, remaining_percent INTO v_container FROM public.product_containers
      WHERE shelf_item_id = v_shelf.id AND user_id = v_routine.user_id AND status = 'active'
      ORDER BY container_number DESC LIMIT 1;
      IF v_container.id IS NULL THEN
        INSERT INTO public.product_containers (shelf_item_id, user_id, container_number, status, remaining_percent, source)
        VALUES (v_shelf.id, v_routine.user_id, 1, 'active', 100, 'initial')
        RETURNING id, remaining_percent INTO v_container;
      END IF;
      INSERT INTO public.routine_product_containers (routine_product_id, container_id, start_percent)
      VALUES (v_existing, v_container.id, coalesce(v_container.remaining_percent, 100));
      INSERT INTO public.routine_product_events (routine_product_id, event_type, container_id, occurred_at)
      VALUES (v_existing, 'introduced', v_container.id, now());
    ELSE
      UPDATE public.routine_products
      SET routine_category_id = v_routine_category,
          frequency_type = v_frequency,
          interval_days = v_interval,
          weekdays = v_weekdays,
          custom_schedule = jsonb_build_object('times', to_jsonb(v_times), 'note', left(coalesce(v_item->>'note', ''), 280)),
          times_of_day = v_times,
          sort_order = v_order,
          updated_at = now()
      WHERE id = v_existing;
    END IF;

    v_keep := v_keep || v_existing;
    v_order := v_order + 1;
  END LOOP;

  UPDATE public.routine_products
  SET status = 'removed', removed_at = now(), updated_at = now()
  WHERE routine_id = p_routine_id
    AND status IN ('planned', 'active')
    AND NOT (id = ANY (v_keep));

  INSERT INTO public.routine_timeline_events (routine_id, event_type, event_at, title, description, metadata)
  VALUES (p_routine_id, 'updated', now(), 'Routine rearranged', 'The product order or schedule changed. Earlier check-ins are kept.', '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_shared_routine(p_content_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_content public.circle_content%ROWTYPE;
  v_routine public.routines%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_content FROM public.circle_content WHERE id = p_content_id;
  IF NOT FOUND OR v_content.routine_id IS NULL OR NOT public.circle_can_read_content(p_content_id) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_routine FROM public.routines WHERE id = v_content.routine_id;
  IF NOT FOUND OR v_routine.user_id <> v_content.author_id THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'routineId', v_routine.id,
    'name', v_routine.name,
    'ownerId', v_routine.user_id,
    'items', public.routine_plan_items(v_routine.id),
    'suggestion', (
      SELECT jsonb_build_object(
        'id', s.id,
        'note', s.note,
        'status', s.status,
        'items', s.proposed,
        'fromUser', s.from_user,
        'createdAt', s.created_at
      )
      FROM public.routine_suggestions s
      WHERE s.content_id = p_content_id
      ORDER BY s.created_at DESC
      LIMIT 1
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.suggest_routine_changes(p_content_id uuid, p_items jsonb, p_note text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_content public.circle_content%ROWTYPE;
  v_routine public.routines%ROWTYPE;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_content FROM public.circle_content WHERE id = p_content_id;
  IF NOT FOUND OR v_content.routine_id IS NULL OR NOT public.circle_can_read_content(p_content_id) THEN
    RAISE EXCEPTION 'That routine is not shared here';
  END IF;
  IF NOT public.circle_is_privileged(v_content.circle_id) THEN
    RAISE EXCEPTION 'Only the Circle owner or a moderator can suggest a change';
  END IF;
  SELECT * INTO v_routine FROM public.routines WHERE id = v_content.routine_id;
  IF NOT FOUND OR v_routine.user_id <> v_content.author_id THEN
    RAISE EXCEPTION 'That routine is not shared here';
  END IF;
  IF v_routine.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Edit your own routine instead';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Suggest at least one product';
  END IF;

  UPDATE public.routine_suggestions
  SET status = 'declined', responded_at = now()
  WHERE content_id = p_content_id AND status = 'pending';

  INSERT INTO public.routine_suggestions (routine_id, content_id, circle_id, from_user, proposed, note)
  VALUES (v_routine.id, p_content_id, v_content.circle_id, auth.uid(), p_items, left(nullif(btrim(coalesce(p_note, '')), ''), 400))
  RETURNING id INTO v_id;

  INSERT INTO public.circle_notifications (circle_id, user_id, type, payload)
  VALUES (
    v_content.circle_id,
    v_routine.user_id,
    'routine_suggestion',
    jsonb_build_object('suggestionId', v_id, 'contentId', p_content_id, 'routineId', v_routine.id)
  );

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_routine_suggestion(p_id uuid, p_accept boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.routine_suggestions%ROWTYPE;
  v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_row FROM public.routine_suggestions WHERE id = p_id;
  IF NOT FOUND OR v_row.status <> 'pending' THEN RAISE EXCEPTION 'That suggestion is no longer open'; END IF;
  SELECT user_id INTO v_owner FROM public.routines WHERE id = v_row.routine_id;
  IF v_owner IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only you can change your routine'; END IF;

  IF p_accept THEN
    PERFORM public.apply_routine_plan(v_row.routine_id, v_row.proposed);
  END IF;

  UPDATE public.routine_suggestions
  SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END, responded_at = now()
  WHERE id = p_id;

  RETURN CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_routine_plan(p_routine_id uuid, p_items jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.routines WHERE id = p_routine_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only you can change your routine';
  END IF;
  PERFORM public.apply_routine_plan(p_routine_id, p_items);
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_routine_suggestions()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id,
    'routineId', s.routine_id,
    'routineName', r.name,
    'contentId', s.content_id,
    'circleId', s.circle_id,
    'note', s.note,
    'items', s.proposed,
    'createdAt', s.created_at
  ) ORDER BY s.created_at DESC), '[]'::jsonb)
  FROM public.routine_suggestions s
  JOIN public.routines r ON r.id = s.routine_id
  WHERE r.user_id = auth.uid() AND s.status = 'pending';
$$;

REVOKE ALL ON FUNCTION public.routine_plan_items(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_routine_plan(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_shared_routine(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.suggest_routine_changes(uuid, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_routine_suggestion(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_routine_plan(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_my_routine_suggestions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shared_routine(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.suggest_routine_changes(uuid, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_routine_suggestion(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_routine_plan(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_routine_suggestions() TO authenticated;

-- Check-ins on a Circle routine count alongside activity check-ins.
CREATE OR REPLACE FUNCTION public.get_circle_member_directory(p_circle_id uuid, p_search text DEFAULT NULL::text)
RETURNS TABLE(user_id uuid, display_name text, avatar_url text, role text, status text, joined_at timestamp with time zone, checkin_count integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  RETURN QUERY
  SELECT
    m.user_id,
    coalesce(p.display_name, 'Member'),
    p.avatar_url,
    m.role,
    m.status,
    m.joined_at,
    (
      (
        SELECT count(*)::integer
        FROM public.circle_checkins ch
        JOIN public.circle_activities a ON a.id = ch.activity_id
        WHERE a.circle_id = p_circle_id AND ch.user_id = m.user_id
      ) + (
        SELECT count(*)::integer
        FROM public.routine_sessions s
        JOIN public.routines r ON r.id = s.routine_id
        WHERE r.user_id = m.user_id
          AND r.source_circle_id = p_circle_id
          AND s.status = 'completed'
      )
    ) AS checkin_count
  FROM public.circle_members m
  LEFT JOIN public.profiles p ON p.id = m.user_id
  WHERE m.circle_id = p_circle_id
    AND m.status IN ('active', 'pending')
    AND (
      p_search IS NULL OR p_search = ''
      OR p.display_name ILIKE '%' || p_search || '%'
    )
  ORDER BY m.joined_at DESC NULLS LAST;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_circle_analytics(p_circle_id uuid, p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_since timestamptz;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  v_since := CASE WHEN p_days IS NULL OR p_days <= 0 THEN '-infinity'::timestamptz ELSE now() - make_interval(days => p_days) END;

  SELECT jsonb_build_object(
    'members', (SELECT count(*) FROM public.circle_members WHERE circle_id = p_circle_id AND status = 'active'),
    'joinedInRange', (
      SELECT count(*) FROM public.circle_members
      WHERE circle_id = p_circle_id AND status = 'active' AND joined_at >= v_since
    ),
    'activities', (SELECT count(*) FROM public.circle_activities WHERE circle_id = p_circle_id),
    'activeActivities', (
      SELECT count(*) FROM public.circle_activities
      WHERE circle_id = p_circle_id AND status IN ('scheduled', 'active')
    ),
    'activityJoins', (
      SELECT count(*)
      FROM public.circle_activity_members am
      JOIN public.circle_activities a ON a.id = am.activity_id
      WHERE a.circle_id = p_circle_id AND am.status = 'active'
    ),
    'checkins', (
      SELECT count(*)
      FROM public.circle_checkins ch
      JOIN public.circle_activities a ON a.id = ch.activity_id
      WHERE a.circle_id = p_circle_id AND ch.created_at >= v_since
    ) + (
      SELECT count(*)
      FROM public.routine_sessions s
      JOIN public.routines r ON r.id = s.routine_id
      WHERE r.source_circle_id = p_circle_id
        AND s.status = 'completed'
        AND s.completed_at >= v_since
    ),
    'journeys', (
      SELECT count(*) FROM public.circle_journeys
      WHERE circle_id = p_circle_id AND status IN ('scheduled', 'active', 'paused')
    ),
    'journeyParticipants', (
      SELECT count(*)
      FROM public.circle_journey_participations p
      JOIN public.circle_journeys j ON j.id = p.circle_journey_id
      WHERE j.circle_id = p_circle_id AND p.status = 'active'
    ),
    'moments', (
      SELECT count(*) FROM public.moments
      WHERE circle_id = p_circle_id AND status = 'published' AND created_at >= v_since
    ),
    'questions', (
      SELECT count(*) FROM public.circle_content
      WHERE circle_id = p_circle_id AND type = 'question' AND status = 'published' AND created_at >= v_since
    ),
    'experiences', (
      SELECT count(*) FROM public.circle_content
      WHERE circle_id = p_circle_id AND type = 'experience' AND status = 'published' AND created_at >= v_since
    )
  ) INTO v_result;

  RETURN v_result;
END;
$function$;
