-- Fix ambiguous tag_type / target_id in save_community_post (PL/pgSQL vars vs community_post_tags columns).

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
  uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
  plain text;
  tag jsonb;
  v_tag_type text;
  v_target_id text;
  product_count integer := 0;
  pos integer := 0;
  next_status text;
  warning text := NULL;
  skin text;
  seen text[] := ARRAY[]::text[];
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_type NOT IN ('question', 'experience') THEN
    RAISE EXCEPTION 'Invalid post type';
  END IF;

  plain := public.community_plain_body(p_body);
  IF p_publish AND char_length(plain) < 10 THEN
    RAISE EXCEPTION 'Post body must be at least 10 characters long.';
  END IF;
  IF char_length(plain) > 280 THEN
    RAISE EXCEPTION 'Post body cannot exceed 280 characters.';
  END IF;

  IF p_post_id IS NULL THEN
    INSERT INTO public.community_posts (type, author_id, body, status, share_skin_type)
    VALUES (p_type, uid, coalesce(p_body, ''), 'draft', false)
    RETURNING * INTO post;
    PERFORM public.community_emit_event('post_created', post.id, jsonb_build_object('type', p_type));
  ELSE
    SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
    IF NOT FOUND OR post.author_id <> uid THEN
      RAISE EXCEPTION 'Post not found';
    END IF;
    IF post.status IN ('removed', 'hidden') THEN
      RAISE EXCEPTION 'This post cannot be edited';
    END IF;
    UPDATE public.community_posts
      SET body = coalesce(p_body, ''), type = p_type, updated_at = now()
      WHERE id = post.id
      RETURNING * INTO post;
  END IF;

  DELETE FROM public.community_post_tags AS cpt
  WHERE cpt.post_id = post.id AND cpt.tag_type <> 'skin_type';

  FOR tag IN SELECT * FROM jsonb_array_elements(coalesce(p_tags, '[]'::jsonb))
  LOOP
    v_tag_type := tag ->> 'type';
    v_target_id := tag ->> 'target_id';
    IF v_tag_type IS NULL OR v_target_id IS NULL OR v_tag_type = 'skin_type' THEN
      RAISE EXCEPTION 'Each tag must store a type and target ID';
    END IF;
    IF (v_tag_type || ':' || v_target_id) = ANY (seen) THEN
      RAISE EXCEPTION 'Duplicate tags are not allowed';
    END IF;
    seen := array_append(seen, v_tag_type || ':' || v_target_id);

    IF v_tag_type = 'product' THEN
      product_count := product_count + 1;
      IF product_count > 5 THEN
        RAISE EXCEPTION 'You can attach a maximum of 5 products per post.';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id::text = v_target_id AND p.merged_into_id IS NULL) THEN
        RAISE EXCEPTION 'Unknown product tag.';
      END IF;
    ELSIF v_tag_type = 'routine' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1 FROM public.routines r WHERE r.id = v_target_id::uuid AND r.user_id = uid
      ) THEN
        RAISE EXCEPTION 'Routine ownership validation failed: You can only attach routines you follow or saved.';
      END IF;
      IF EXISTS (SELECT 1 FROM public.routines r WHERE r.id = v_target_id::uuid AND r.visibility = 'private') THEN
        RAISE EXCEPTION 'Routine privacy validation failed: Cannot attach a private routine.';
      END IF;
    ELSIF v_tag_type = 'journey' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1 FROM public.journeys j WHERE j.id = v_target_id::uuid AND j.visibility = 'public'
      ) THEN
        RAISE EXCEPTION 'Only published journeys can be attached.';
      END IF;
    ELSIF v_tag_type = 'circle' THEN
      IF v_target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_circle_visible(v_target_id::uuid, uid) THEN
        RAISE EXCEPTION 'That circle is not visible to you.';
      END IF;
    ELSIF v_tag_type = 'user' THEN
      IF NOT EXISTS (SELECT 1 FROM public.unmask_public_profiles p WHERE p.user_id::text = v_target_id) THEN
        RAISE EXCEPTION 'Unknown user tag.';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported tag type';
    END IF;

    INSERT INTO public.community_post_tags (post_id, tag_type, target_id, position, usage_duration)
    VALUES (post.id, v_tag_type, v_target_id, pos, tag ->> 'usage_duration');
    pos := pos + 1;
    PERFORM public.community_emit_event('tag_attached', post.id, jsonb_build_object('tagType', v_tag_type, 'targetId', v_target_id));
  END LOOP;

  DELETE FROM public.community_post_skin_snapshots WHERE post_id = post.id;
  IF p_share_skin_type IS TRUE THEN
    SELECT pr.skin_type INTO skin FROM public.profiles pr WHERE pr.id = uid;
    IF skin IS NOT NULL AND btrim(skin) <> '' AND lower(skin) <> 'unknown' THEN
      INSERT INTO public.community_post_skin_snapshots (post_id, skin_type) VALUES (post.id, skin);
      UPDATE public.community_posts SET share_skin_type = true WHERE id = post.id;
    ELSE
      UPDATE public.community_posts SET share_skin_type = false WHERE id = post.id;
    END IF;
  ELSE
    UPDATE public.community_posts SET share_skin_type = false WHERE id = post.id;
  END IF;

  IF p_publish THEN
    IF public.community_detect_medical(plain) THEN
      next_status := 'under_review';
      warning := 'Notice: Your post contains language that appears to make medical treatment or diagnosis claims. It has been set to Under Review and is currently visible only to you and administrators.';
    ELSE
      next_status := 'published';
    END IF;
    IF NOT public.community_status_allowed(post.status, next_status) AND post.status <> next_status THEN
      IF post.status = 'published' AND next_status = 'under_review' THEN
        NULL;
      ELSIF post.status = 'under_review' AND next_status IN ('published', 'under_review') THEN
        NULL;
      ELSIF post.status = 'draft' THEN
        NULL;
      ELSE
        RAISE EXCEPTION 'Invalid status transition from % to %', post.status, next_status;
      END IF;
    END IF;
    UPDATE public.community_posts
      SET status = next_status,
          published_at = CASE WHEN next_status = 'published' THEN coalesce(published_at, now()) ELSE published_at END,
          updated_at = now()
      WHERE id = post.id
      RETURNING * INTO post;
    IF next_status = 'published' THEN
      PERFORM public.community_emit_event('post_published', post.id, '{}'::jsonb);
    ELSE
      PERFORM public.community_emit_event('post_moderated', post.id, jsonb_build_object('reason', 'medical_claim_detected'));
    END IF;
  END IF;

  RETURN public.community_project_post(post.id, true) || jsonb_build_object('warning', warning);
END;
$$;