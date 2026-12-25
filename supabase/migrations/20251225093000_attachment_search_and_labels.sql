-- Attachment search, unavailable products, routine period labels, and the 5-product message.

CREATE OR REPLACE FUNCTION public.save_community_post(
  p_post_id uuid,
  p_type text,
  p_body text,
  p_tags jsonb,
  p_share_skin_type boolean,
  p_publish boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
  v_plain text;
  v_tag jsonb;
  v_tag_type text;
  v_target_id text;
  v_product_count integer := 0;
  v_pos integer := 0;
  v_next_status text;
  v_warning text := NULL;
  v_skin text;
  v_seen text[] := ARRAY[]::text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_type NOT IN ('question', 'experience') THEN
    RAISE EXCEPTION 'Invalid post type';
  END IF;

  v_plain := public.community_plain_body(p_body);
  IF p_publish AND char_length(v_plain) < 10 THEN
    RAISE EXCEPTION 'Post body must be at least 10 characters long.';
  END IF;
  IF char_length(v_plain) > 1000 THEN
    RAISE EXCEPTION 'Posts can be up to 1,000 characters.';
  END IF;

  IF p_post_id IS NULL THEN
    INSERT INTO public.community_posts AS cp (type, author_id, body, status, share_skin_type)
    VALUES (p_type, v_uid, coalesce(p_body, ''), 'draft', false)
    RETURNING cp.* INTO post;
    PERFORM public.community_emit_event('post_created', post.id, jsonb_build_object('type', p_type));
  ELSE
    SELECT cp.* INTO post
    FROM public.community_posts AS cp
    WHERE cp.id = p_post_id;
    IF NOT FOUND OR post.author_id <> v_uid THEN
      RAISE EXCEPTION 'Post not found';
    END IF;
    IF post.status IN ('removed', 'hidden') THEN
      RAISE EXCEPTION 'This post cannot be edited';
    END IF;
    UPDATE public.community_posts AS cp
      SET body = coalesce(p_body, ''), type = p_type, updated_at = now()
      WHERE cp.id = post.id
      RETURNING cp.* INTO post;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.community_post_tags AS cpt
    WHERE cpt.post_id = post.id
      AND cpt.tag_type <> 'skin_type'
  ) THEN
    DELETE FROM public.community_post_tags AS cpt
    WHERE cpt.post_id = post.id
      AND cpt.tag_type <> 'skin_type';
  END IF;

  FOR v_tag IN SELECT value FROM jsonb_array_elements(coalesce(p_tags, '[]'::jsonb))
  LOOP
    v_tag_type := v_tag ->> 'type';
    v_target_id := v_tag ->> 'target_id';
    IF v_tag_type IS NULL OR v_target_id IS NULL OR v_tag_type = 'skin_type' THEN
      RAISE EXCEPTION 'Each tag must store a type and target ID';
    END IF;
    IF (v_tag_type || ':' || v_target_id) = ANY (v_seen) THEN
      RAISE EXCEPTION 'Duplicate tags are not allowed';
    END IF;
    v_seen := array_append(v_seen, v_tag_type || ':' || v_target_id);

    IF v_tag_type = 'product' THEN
      v_product_count := v_product_count + 1;
      IF v_product_count > 5 THEN
        RAISE EXCEPTION 'You can tag up to 5 products.';
      END IF;
      IF NOT EXISTS (
        SELECT 1
        FROM public.products AS p
        WHERE p.id::text = v_target_id
          AND p.merged_into_id IS NULL
      ) THEN
        RAISE EXCEPTION 'Unknown product tag.';
      END IF;
    ELSIF v_tag_type = 'routine' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1
        FROM public.routines AS r
        WHERE r.id = v_target_id::uuid
          AND r.user_id = v_uid
      ) THEN
        RAISE EXCEPTION 'Routine ownership validation failed: You can only attach routines you follow or saved.';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM public.routines AS r
        WHERE r.id = v_target_id::uuid
          AND r.visibility = 'private'
      ) THEN
        RAISE EXCEPTION 'Routine privacy validation failed: Cannot attach a private routine.';
      END IF;
    ELSIF v_tag_type = 'journey' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1
        FROM public.journeys AS j
        WHERE j.id = v_target_id::uuid
          AND j.visibility = 'public'
      ) THEN
        RAISE EXCEPTION 'Only published journeys can be attached.';
      END IF;
    ELSIF v_tag_type = 'circle' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_circle_visible(v_target_id::uuid, v_uid) THEN
        RAISE EXCEPTION 'That circle is not visible to you.';
      END IF;
    ELSIF v_tag_type = 'user' THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.unmask_public_profiles AS p
        WHERE p.user_id::text = v_target_id
      ) THEN
        RAISE EXCEPTION 'Unknown user tag.';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported tag type';
    END IF;

    INSERT INTO public.community_post_tags AS cpt (post_id, tag_type, target_id, position, usage_duration)
    VALUES (post.id, v_tag_type, v_target_id, v_pos, v_tag ->> 'usage_duration');
    v_pos := v_pos + 1;
    PERFORM public.community_emit_event(
      'tag_attached',
      post.id,
      jsonb_build_object('tagType', v_tag_type, 'targetId', v_target_id)
    );
  END LOOP;

  DELETE FROM public.community_post_skin_snapshots AS snap
  WHERE snap.post_id = post.id;
  IF p_share_skin_type IS TRUE THEN
    SELECT pr.skin_type INTO v_skin
    FROM public.profiles AS pr
    WHERE pr.id = v_uid;
    IF v_skin IS NOT NULL AND btrim(v_skin) <> '' AND lower(v_skin) <> 'unknown' THEN
      INSERT INTO public.community_post_skin_snapshots AS snap (post_id, skin_type)
      VALUES (post.id, v_skin);
      UPDATE public.community_posts AS cp
        SET share_skin_type = true
        WHERE cp.id = post.id;
    ELSE
      UPDATE public.community_posts AS cp
        SET share_skin_type = false
        WHERE cp.id = post.id;
    END IF;
  ELSE
    UPDATE public.community_posts AS cp
      SET share_skin_type = false
      WHERE cp.id = post.id;
  END IF;

  IF p_publish THEN
    IF public.community_detect_medical(v_plain) THEN
      v_next_status := 'under_review';
      v_warning := 'Notice: Your post contains language that appears to make medical treatment or diagnosis claims. It has been set to Under Review and is currently visible only to you and administrators.';
    ELSE
      v_next_status := 'published';
    END IF;
    IF NOT public.community_status_allowed(post.status, v_next_status) AND post.status <> v_next_status THEN
      IF post.status = 'published' AND v_next_status = 'under_review' THEN
        NULL;
      ELSIF post.status = 'under_review' AND v_next_status IN ('published', 'under_review') THEN
        NULL;
      ELSIF post.status = 'draft' THEN
        NULL;
      ELSE
        RAISE EXCEPTION 'Invalid status transition from % to %', post.status, v_next_status;
      END IF;
    END IF;
    UPDATE public.community_posts AS cp
      SET status = v_next_status,
          published_at = CASE WHEN v_next_status = 'published' THEN coalesce(cp.published_at, now()) ELSE cp.published_at END,
          updated_at = now()
      WHERE cp.id = post.id
      RETURNING cp.* INTO post;
    IF v_next_status = 'published' THEN
      PERFORM public.community_emit_event('post_published', post.id, '{}'::jsonb);
    ELSE
      PERFORM public.community_emit_event('post_moderated', post.id, jsonb_build_object('reason', 'medical_claim_detected'));
    END IF;
  END IF;

  RETURN public.community_project_post(post.id, true) || jsonb_build_object('warning', v_warning);
END;
$$;

REVOKE ALL ON FUNCTION public.save_community_post(uuid, text, text, jsonb, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_community_post(uuid, text, text, jsonb, boolean, boolean) TO authenticated;



CREATE OR REPLACE FUNCTION public.search_community_tag_targets(p_type text, p_query text, p_post_text text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  q text := lower(btrim(coalesce(p_query, '')));
  q_handle text := replace(q, '@', '');
  post_text text := lower(coalesce(p_post_text, ''));
BEGIN
  IF p_type = 'product' THEN
    RETURN coalesce((
      SELECT jsonb_agg(row_to_json(s)::jsonb)
      FROM (
        SELECT
          p.id::text AS id,
          p.canonical_name AS name,
          public.community_product_handle(p.canonical_name) AS subtitle,
          public.community_product_handle(p.canonical_name) AS handle,
          coalesce((
            SELECT pi.image_url FROM public.product_images pi
            WHERE pi.product_id = p.id
            ORDER BY pi.is_canonical DESC, pi.sort_order ASC LIMIT 1
          ), p.metadata ->> 'image_url') AS "thumbnailUrl",
          (
            SELECT count(*) FROM unnest(regexp_split_to_array(post_text, '\s+')) w
            WHERE length(w) > 2 AND position(w IN lower(p.canonical_name)) > 0
          ) AS relevance
        FROM public.products p
        WHERE p.merged_into_id IS NULL
          AND coalesce(p.lifecycle_status, 'verified') NOT IN ('rejected', 'merged', 'removed')
          AND (
            q = ''
            OR lower(p.canonical_name) LIKE '%' || q || '%'
            OR lower(p.brand_name) LIKE '%' || q || '%'
            OR replace(public.community_product_handle(p.canonical_name), '@', '') LIKE '%' || q_handle || '%'
          )
        ORDER BY relevance DESC, p.canonical_name ASC
        LIMIT 30
      ) s
    ), '[]'::jsonb);
  END IF;

  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_type = 'routine' THEN
    RETURN coalesce((
      SELECT jsonb_agg(row_to_json(s)::jsonb)
      FROM (
        SELECT
          r.id::text AS id,
          r.name AS name,
          (
            SELECT count(*)::text || ' steps'
            FROM public.routine_products rp
            WHERE rp.routine_id = r.id AND rp.removed_at IS NULL
          ) AS subtitle,
          (
            SELECT coalesce(pi.image_url, prod.metadata ->> 'image_url')
            FROM public.routine_products rp
            JOIN public.product_variants pv ON pv.id = rp.variant_id
            JOIN public.products prod ON prod.id = pv.product_id
            LEFT JOIN public.product_images pi ON pi.product_id = prod.id AND pi.is_canonical
            WHERE rp.routine_id = r.id AND rp.removed_at IS NULL
            ORDER BY rp.sort_order
            LIMIT 1
          ) AS "thumbnailUrl"
        FROM public.routines r
        WHERE r.user_id = uid
          AND r.visibility <> 'private'
          AND (q = '' OR lower(r.name) LIKE '%' || q || '%')
        ORDER BY r.name
        LIMIT 30
      ) s
    ), '[]'::jsonb);
  END IF;

  IF p_type = 'circle' THEN
    RETURN coalesce((
      SELECT jsonb_agg(row_to_json(s)::jsonb)
      FROM (
        SELECT
          c.id::text AS id,
          c.name AS name,
          c.member_count::text || ' members' AS subtitle,
          coalesce(c.cover_path, c.avatar_path) AS "thumbnailUrl"
        FROM public.circles c
        WHERE public.community_circle_visible(c.id, uid)
          AND (q = '' OR lower(c.name) LIKE '%' || q || '%')
        ORDER BY c.name
        LIMIT 30
      ) s
    ), '[]'::jsonb);
  END IF;

  IF p_type = 'journey' THEN
    RETURN coalesce((
      SELECT jsonb_agg(row_to_json(s)::jsonb)
      FROM (
        SELECT
          j.id::text AS id,
          j.title AS name,
          CASE
            WHEN j.target_type = 'weeks' AND j.target_value IS NOT NULL
              THEN 'Week ' || GREATEST(1, (EXTRACT(EPOCH FROM (now() - j.started_at)) / 604800)::int + 1) || ' of ' || j.target_value
            ELSE 'Journey in progress'
          END AS subtitle,
          j.legacy_image AS "thumbnailUrl"
        FROM public.journeys j
        WHERE j.visibility = 'public'
          AND (q = '' OR lower(j.title) LIKE '%' || q || '%')
        ORDER BY j.title
        LIMIT 30
      ) s
    ), '[]'::jsonb);
  END IF;

  IF p_type = 'user' THEN
    RETURN coalesce((
      SELECT jsonb_agg(row_to_json(s)::jsonb)
      FROM (
        SELECT
          p.user_id::text AS id,
          p.display_name AS name,
          '@' || p.handle AS subtitle,
          '@' || p.handle AS handle,
          p.avatar_url AS "thumbnailUrl"
        FROM public.unmask_public_profiles p
        WHERE q = '' OR lower(p.display_name) LIKE '%' || q || '%' OR lower(p.handle) LIKE '%' || q || '%'
        ORDER BY p.display_name
        LIMIT 30
      ) s
    ), '[]'::jsonb);
  END IF;

  RAISE EXCEPTION 'Unsupported search type';
END;
$$;

REVOKE ALL ON FUNCTION public.search_community_tag_targets(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_community_tag_targets(text, text, text) TO anon, authenticated;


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
