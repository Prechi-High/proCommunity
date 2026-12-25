-- Raise the question and experience body limit to 1,000 characters.
-- Enforce it in save_community_post and with a table check on the plain body.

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
        RAISE EXCEPTION 'You can attach a maximum of 5 products per post.';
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

ALTER TABLE public.community_posts
  DROP CONSTRAINT IF EXISTS community_posts_body_plain_len_check;
ALTER TABLE public.community_posts
  ADD CONSTRAINT community_posts_body_plain_len_check
  CHECK (char_length(public.community_plain_body(body)) <= 1000);
