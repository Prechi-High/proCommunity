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
        frequency_type, interval_days, weekdays, custom_schedule, required, sort_order
      )
      VALUES (
        p_routine_id, v_routine_category, v_shelf.id, v_shelf.variant_id, now(), 'active',
        v_frequency, v_interval, v_weekdays,
        jsonb_build_object('times', to_jsonb(v_times), 'note', left(coalesce(v_item->>'note', ''), 280)),
        true, v_order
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

