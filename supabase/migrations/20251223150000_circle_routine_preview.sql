-- Circle members: read-only preview of a creator routine linked to an active Circle activity.
CREATE OR REPLACE FUNCTION public.get_circle_routine_preview(p_circle_id uuid, p_routine_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_routine public.routines%ROWTYPE;
  v_products jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.circle_is_active_member(p_circle_id) THEN
    RAISE EXCEPTION 'Circle membership required';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.circle_activities ca
    WHERE ca.circle_id = p_circle_id
      AND ca.routine_id = p_routine_id
      AND ca.status = ANY (ARRAY['scheduled'::text, 'active'::text])
  ) THEN
    RAISE EXCEPTION 'Routine is not linked to an active activity in this Circle';
  END IF;

  SELECT * INTO v_routine FROM public.routines r WHERE r.id = p_routine_id;
  IF v_routine.id IS NULL THEN
    RAISE EXCEPTION 'Routine not found';
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', rp.id,
        'order', rp.sort_order,
        'productId', coalesce(p.id::text, rp.variant_id::text, ''),
        'variantId', rp.variant_id,
        'shelfItemId', rp.shelf_item_id,
        'productName', coalesce(p.canonical_name, 'Product'),
        'brand', coalesce(p.brand_name, ''),
        'image', coalesce(p.metadata ->> 'image_url', ''),
        'actionTitle', coalesce(rc.display_name, 'Step'),
        'formatLabel', coalesce(rc.display_name, 'Product'),
        'frequencyType', rp.frequency_type,
        'intervalDays', rp.interval_days,
        'weekdays', rp.weekdays,
        'sectionType', 'anytime',
        'remainingPercent', coalesce(pcon.remaining_percent, 100),
        'dueNow', true,
        'sessionState', 'due',
        'completedToday', false,
        'skippedToday', false
      )
      ORDER BY rp.sort_order
    ),
    '[]'::jsonb
  )
  INTO v_products
  FROM public.routine_products rp
  LEFT JOIN public.routine_categories rc ON rc.id = rp.routine_category_id
  LEFT JOIN public.shelf_items si ON si.id = rp.shelf_item_id
  LEFT JOIN public.product_variants pv ON pv.id = si.variant_id
  LEFT JOIN public.products p ON p.id = pv.product_id
  LEFT JOIN LATERAL (
    SELECT pc.remaining_percent
    FROM public.routine_product_containers rpc
    JOIN public.product_containers pc ON pc.id = rpc.container_id
    WHERE rpc.routine_product_id = rp.id
    ORDER BY rpc.ended_at NULLS FIRST, rpc.started_at DESC NULLS LAST
    LIMIT 1
  ) pcon ON true
  WHERE rp.routine_id = p_routine_id
    AND rp.status = ANY (ARRAY['planned'::text, 'active'::text]);

  RETURN jsonb_build_object(
    'id', v_routine.id,
    'name', v_routine.name,
    'domain', v_routine.domain,
    'goalType', v_routine.goal_type,
    'circleGoalId', v_routine.circle_goal_id,
    'journeyId', v_routine.journey_id,
    'routineType', v_routine.routine_type,
    'status', v_routine.status,
    'visibility', v_routine.visibility,
    'timezone', v_routine.timezone,
    'startAt', v_routine.start_at,
    'plannedEndAt', v_routine.planned_end_at,
    'dayNumber', 1,
    'needsCompletionChoice', false,
    'currentSessionId', NULL,
    'allDueComplete', false,
    'creatorId', v_routine.user_id,
    'allProducts', v_products
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_circle_routine_preview(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_routine_preview(uuid, uuid) TO authenticated;