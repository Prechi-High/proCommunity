-- One thumbnail per routine step, in step order.

CREATE OR REPLACE FUNCTION public.resolve_community_tag(p_type text, p_target_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  viewer uuid := auth.uid();
  thumb text;
  step_count integer;
  periods text[];
  product_thumbs text[];
  week_total integer;
  week_current integer;
  started timestamptz;
  routine_name text;
  journey_title text;
  product_available boolean;
BEGIN
  IF p_type = 'product' THEN
    SELECT pi.image_url INTO thumb
    FROM public.product_images pi
    WHERE pi.product_id::text = p_target_id
    ORDER BY pi.is_canonical DESC, pi.sort_order ASC
    LIMIT 1;
    RETURN (
      SELECT jsonb_build_object(
        'type', 'product',
        'targetId', p.id::text,
        'available', p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'verified') NOT IN ('removed', 'rejected', 'merged'),
        'name', p.canonical_name,
        'handle', public.community_product_handle(p.canonical_name),
        'label', CASE
          WHEN p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'verified') NOT IN ('removed', 'rejected', 'merged')
            THEN public.community_product_handle(p.canonical_name)
          ELSE 'Unavailable'
        END,
        'subtitle', p.brand_name,
        'thumbnailUrl', CASE
          WHEN p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'verified') NOT IN ('removed', 'rejected', 'merged')
            THEN coalesce(thumb, p.metadata ->> 'image_url')
          ELSE NULL
        END
      )
      FROM public.products p
      WHERE p.id::text = p_target_id
    );
  END IF;

  IF p_type = 'routine' THEN
    IF p_target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_routine_visible(p_target_id::uuid, viewer) THEN
      RETURN jsonb_build_object('type', 'routine', 'targetId', p_target_id, 'available', false, 'label', 'Unavailable');
    END IF;
    SELECT r.name INTO routine_name FROM public.routines r WHERE r.id = p_target_id::uuid;
    SELECT count(*) INTO step_count
    FROM public.routine_products rp
    WHERE rp.routine_id = p_target_id::uuid AND rp.removed_at IS NULL;
    SELECT coalesce(array_agg(period ORDER BY CASE period WHEN 'Morning' THEN 1 WHEN 'Evening' THEN 2 ELSE 3 END), ARRAY[]::text[])
      INTO periods
    FROM (
      SELECT DISTINCT CASE
        WHEN sec.section_type = 'night' THEN 'Evening'
        ELSE initcap(replace(sec.section_type, '_', ' '))
      END AS period
      FROM public.routine_sections sec
      WHERE sec.routine_id = p_target_id::uuid
    ) labeled;
    SELECT coalesce(array_agg(img), ARRAY[]::text[])
      INTO product_thumbs
    FROM (
      SELECT coalesce((
        SELECT pi.image_url
        FROM public.product_images pi
        WHERE pi.product_id = prod.id
        ORDER BY pi.is_canonical DESC, pi.sort_order ASC
        LIMIT 1
      ), prod.metadata ->> 'image_url') AS img
      FROM public.routine_products rp
      JOIN public.product_variants pv ON pv.id = rp.variant_id
      JOIN public.products prod ON prod.id = pv.product_id
      WHERE rp.routine_id = p_target_id::uuid AND rp.removed_at IS NULL
      ORDER BY rp.sort_order
      LIMIT 6
    ) s
    WHERE img IS NOT NULL;
    SELECT coalesce(product_thumbs[1], NULL) INTO thumb;
    RETURN jsonb_build_object(
      'type', 'routine',
      'targetId', p_target_id,
      'available', true,
      'label', '@myroutines',
      'name', routine_name,
      'subtitle', step_count::text || ' step' || CASE WHEN step_count = 1 THEN '' ELSE 's' END
        || CASE WHEN coalesce(array_length(periods, 1), 0) > 0 THEN ' · ' || array_to_string(periods, ' + ') ELSE '' END,
      'thumbnailUrl', thumb,
      'stepCount', step_count,
      'periods', to_jsonb(periods),
      'productThumbs', to_jsonb(product_thumbs)
    );
  END IF;

  IF p_type = 'journey' THEN
    IF p_target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_journey_visible(p_target_id::uuid, viewer) THEN
      RETURN jsonb_build_object('type', 'journey', 'targetId', p_target_id, 'available', false, 'label', 'Unavailable');
    END IF;
    SELECT j.started_at, CASE WHEN j.target_type = 'weeks' THEN j.target_value ELSE NULL END, j.legacy_image, j.title
      INTO started, week_total, thumb, journey_title
    FROM public.journeys j WHERE j.id = p_target_id::uuid;
    week_current := GREATEST(1, (EXTRACT(EPOCH FROM (now() - started)) / 604800)::int + 1);
    IF week_total IS NOT NULL THEN
      week_current := LEAST(week_current, week_total);
    END IF;
    RETURN jsonb_build_object(
      'type', 'journey',
      'targetId', p_target_id,
      'available', true,
      'label', '@myjourneys',
      'name', journey_title,
      'subtitle', CASE WHEN week_total IS NOT NULL THEN 'Week ' || week_current || ' of ' || week_total ELSE 'Journey in progress' END,
      'thumbnailUrl', thumb,
      'weekCurrent', week_current,
      'weekTotal', week_total
    );
  END IF;

  IF p_type = 'circle' THEN
    IF p_target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_circle_visible(p_target_id::uuid, viewer) THEN
      RETURN jsonb_build_object('type', 'circle', 'targetId', p_target_id, 'available', false, 'label', 'Unavailable');
    END IF;
    RETURN (
      SELECT jsonb_build_object(
        'type', 'circle',
        'targetId', c.id::text,
        'available', true,
        'name', c.name,
        'label', '@' || c.name,
        'subtitle', c.member_count::text || ' members',
        'thumbnailUrl', coalesce(c.cover_path, c.avatar_path),
        'memberCount', c.member_count
      )
      FROM public.circles c WHERE c.id = p_target_id::uuid
    );
  END IF;

  IF p_type = 'user' THEN
    RETURN (
      SELECT jsonb_build_object(
        'type', 'user',
        'targetId', p.user_id::text,
        'available', true,
        'name', p.display_name,
        'handle', '@' || p.handle,
        'label', '@' || p.handle,
        'subtitle', '@' || p.handle,
        'thumbnailUrl', p.avatar_url
      )
      FROM public.unmask_public_profiles p
      WHERE p.user_id::text = p_target_id
    );
  END IF;

  IF p_type = 'skin_type' THEN
    RETURN jsonb_build_object(
      'type', 'skin_type',
      'targetId', p_target_id,
      'available', true,
      'label', '@skintype',
      'name', p_target_id,
      'subtitle', p_target_id
    );
  END IF;

  RETURN jsonb_build_object('type', p_type, 'targetId', p_target_id, 'available', false, 'label', 'Unavailable');
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_community_tag(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_community_tag(text, text) TO anon, authenticated;
