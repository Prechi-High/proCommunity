-- Community questions & experiences: posts, tags, answers, reactions, events.
-- Writes go through RPCs. RLS is enabled on every table.

CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('question', 'experience')),
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'under_review', 'hidden', 'removed')),
  share_skin_type boolean NOT NULL DEFAULT false,
  like_count integer NOT NULL DEFAULT 0,
  answer_count integer NOT NULL DEFAULT 0,
  share_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.community_post_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  tag_type text NOT NULL CHECK (tag_type IN ('product', 'routine', 'circle', 'journey', 'user', 'skin_type')),
  target_id text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  usage_duration text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, tag_type, target_id)
);

CREATE TABLE IF NOT EXISTS public.community_post_skin_snapshots (
  post_id uuid PRIMARY KEY REFERENCES public.community_posts (id) ON DELETE CASCADE,
  skin_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_post_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL,
  usage_duration text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('like', 'share')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id, kind)
);

CREATE TABLE IF NOT EXISTS public.community_post_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  post_id uuid REFERENCES public.community_posts (id) ON DELETE SET NULL,
  actor_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_posts_feed_idx
  ON public.community_posts (published_at DESC)
  WHERE status = 'published';
CREATE INDEX IF NOT EXISTS community_posts_author_idx
  ON public.community_posts (author_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS community_post_tags_target_idx
  ON public.community_post_tags (tag_type, target_id);
CREATE INDEX IF NOT EXISTS community_post_answers_post_idx
  ON public.community_post_answers (post_id, created_at);
CREATE INDEX IF NOT EXISTS community_post_events_type_idx
  ON public.community_post_events (event_type, created_at DESC);

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_skin_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.community_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
      OR coalesce((auth.jwt() -> 'app_metadata' ->> 'is_admin') IN ('true', 't', '1'), false);
$$;

CREATE OR REPLACE FUNCTION public.community_plain_body(p_body text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT btrim(regexp_replace(coalesce(p_body, ''), '\{\{tag:[0-9]+\}\}', '', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.community_detect_medical(p_body text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(p_body, '') ~* '\m(cures?|heals?|treats?|treatment for|diagnos(e|es|ed|is)|prescription( strength)?|remission)\M';
$$;

CREATE OR REPLACE FUNCTION public.community_status_allowed(p_from text, p_to text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_from = p_to THEN true
    WHEN p_from = 'draft' AND p_to IN ('published', 'under_review', 'removed') THEN true
    WHEN p_from = 'published' AND p_to IN ('hidden', 'removed') THEN true
    WHEN p_from = 'under_review' AND p_to IN ('published', 'removed', 'hidden') THEN true
    WHEN p_from = 'hidden' AND p_to IN ('published', 'removed') THEN true
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.community_product_handle(p_name text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  words text[];
BEGIN
  words := regexp_split_to_array(btrim(regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', ' ', 'g')), '\s+');
  IF words IS NULL OR array_length(words, 1) IS NULL THEN
    RETURN '@product';
  END IF;
  IF array_length(words, 1) >= 2 THEN
    RETURN '@' || words[1] || words[2];
  END IF;
  RETURN '@' || words[1];
END;
$$;

CREATE OR REPLACE FUNCTION public.community_can_read_post(p_post public.community_posts)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT p_post.status = 'published'
      OR p_post.author_id = auth.uid()
      OR public.community_is_admin();
$$;

CREATE OR REPLACE FUNCTION public.community_routine_visible(p_routine_id uuid, p_viewer uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec public.routines%ROWTYPE;
BEGIN
  SELECT * INTO rec FROM public.routines WHERE id = p_routine_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF rec.visibility = 'private' THEN
    RETURN false;
  END IF;
  IF rec.user_id = p_viewer THEN
    RETURN true;
  END IF;
  IF rec.visibility = 'public' THEN
    RETURN true;
  END IF;
  IF rec.visibility = 'circle' AND rec.circle_goal_id IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1 FROM public.circle_members cm
      WHERE cm.circle_id = rec.circle_goal_id
        AND cm.user_id = p_viewer
        AND cm.status = 'active'
    );
  END IF;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.community_circle_visible(p_circle_id uuid, p_viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.circles c
    WHERE c.id = p_circle_id
      AND c.status = 'active'
      AND (
        c.visibility = 'public'
        OR c.owner_id = p_viewer
        OR EXISTS (
          SELECT 1 FROM public.circle_members cm
          WHERE cm.circle_id = c.id AND cm.user_id = p_viewer AND cm.status = 'active'
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.community_journey_visible(p_journey_id uuid, p_viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = p_journey_id
      AND (j.visibility = 'public' OR j.user_id = p_viewer)
  );
$$;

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
  handle text;
  step_count integer;
  periods text[];
  product_thumbs text[];
  week_total integer;
  week_current integer;
  started timestamptz;
  routine_name text;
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
        'available', p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'active') <> 'removed',
        'name', p.canonical_name,
        'handle', public.community_product_handle(p.canonical_name),
        'label', CASE
          WHEN p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'active') <> 'removed'
            THEN public.community_product_handle(p.canonical_name)
          ELSE 'Unavailable'
        END,
        'subtitle', p.brand_name,
        'thumbnailUrl', CASE
          WHEN p.merged_into_id IS NULL AND coalesce(p.lifecycle_status, 'active') <> 'removed'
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
    SELECT coalesce(array_agg(DISTINCT initcap(replace(sec.section_type, '_', ' '))), ARRAY[]::text[])
      INTO periods
    FROM public.routine_sections sec
    WHERE sec.routine_id = p_target_id::uuid;
    SELECT coalesce(array_agg(img), ARRAY[]::text[])
      INTO product_thumbs
    FROM (
      SELECT coalesce(pimg.image_url, prod.metadata ->> 'image_url') AS img
      FROM public.routine_products rp
      JOIN public.product_variants pv ON pv.id = rp.variant_id
      JOIN public.products prod ON prod.id = pv.product_id
      LEFT JOIN public.product_images pimg ON pimg.product_id = prod.id AND pimg.is_canonical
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
      'subtitle', step_count::text || ' steps' || CASE WHEN coalesce(array_length(periods, 1), 0) > 0 THEN ' · ' || array_to_string(periods, ' + ') ELSE '' END,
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
    SELECT j.started_at, CASE WHEN j.target_type = 'weeks' THEN j.target_value ELSE NULL END, j.legacy_image
      INTO started, week_total, thumb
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
        'thumbnailUrl', c.cover_path,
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

CREATE OR REPLACE FUNCTION public.community_project_post(p_post_id uuid, p_include_answers boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post public.community_posts%ROWTYPE;
  author_name text;
  author_handle text;
  author_avatar text;
  tags jsonb := '[]'::jsonb;
  answers jsonb := '[]'::jsonb;
  skin text := NULL;
  tag_row public.community_post_tags%ROWTYPE;
  resolved jsonb;
BEGIN
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR NOT public.community_can_read_post(post) THEN
    RETURN NULL;
  END IF;

  SELECT p.display_name, p.handle, p.avatar_url
    INTO author_name, author_handle, author_avatar
  FROM public.unmask_public_profiles p
  WHERE p.user_id = post.author_id;

  IF post.share_skin_type THEN
    SELECT s.skin_type INTO skin FROM public.community_post_skin_snapshots s WHERE s.post_id = post.id;
  END IF;

  FOR tag_row IN
    SELECT * FROM public.community_post_tags t WHERE t.post_id = post.id ORDER BY t.position, t.created_at
  LOOP
    resolved := coalesce(public.resolve_community_tag(tag_row.tag_type, tag_row.target_id),
      jsonb_build_object('type', tag_row.tag_type, 'targetId', tag_row.target_id, 'available', false, 'label', 'Unavailable'));
    IF tag_row.usage_duration IS NOT NULL THEN
      resolved := resolved || jsonb_build_object('usageDuration', tag_row.usage_duration);
    END IF;
    tags := tags || jsonb_build_array(resolved);
  END LOOP;

  IF skin IS NOT NULL THEN
    tags := tags || jsonb_build_array(jsonb_build_object(
      'type', 'skin_type', 'targetId', skin, 'available', true, 'label', '@skintype', 'name', skin, 'subtitle', skin
    ));
  END IF;

  IF p_include_answers THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'postId', a.post_id,
      'authorId', a.author_id,
      'authorName', coalesce(pp.display_name, 'Member'),
      'authorAvatar', pp.avatar_url,
      'body', a.body,
      'isAuthor', a.author_id = post.author_id,
      'usageDuration', a.usage_duration,
      'createdAt', a.created_at
    ) ORDER BY a.created_at), '[]'::jsonb)
    INTO answers
    FROM public.community_post_answers a
    LEFT JOIN public.unmask_public_profiles pp ON pp.user_id = a.author_id
    WHERE a.post_id = post.id;
  END IF;

  RETURN jsonb_build_object(
    'id', post.id,
    'type', post.type,
    'authorId', post.author_id,
    'authorName', coalesce(author_name, 'Member'),
    'authorHandle', author_handle,
    'authorAvatar', author_avatar,
    'body', post.body,
    'status', post.status,
    'shareSkinType', post.share_skin_type,
    'skinTypeSnapshot', skin,
    'tags', tags,
    'answers', answers,
    'answerCount', post.answer_count,
    'likeCount', post.like_count,
    'shareCount', post.share_count,
    'createdAt', post.created_at,
    'updatedAt', post.updated_at,
    'publishedAt', post.published_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.community_emit_event(p_type text, p_post_id uuid, p_payload jsonb DEFAULT '{}'::jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.community_post_events (event_type, post_id, actor_id, payload)
  VALUES (p_type, p_post_id, auth.uid(), coalesce(p_payload, '{}'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.community_notify(p_user_id uuid, p_type text, p_title text, p_body text, p_payload jsonb, p_dedupe text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RETURN;
  END IF;
  INSERT INTO public.user_in_app_notifications (user_id, notification_type, dedupe_key, title, body, payload)
  VALUES (p_user_id, p_type, p_dedupe, p_title, p_body, coalesce(p_payload, '{}'::jsonb))
  ON CONFLICT (user_id, dedupe_key) DO NOTHING;
EXCEPTION WHEN undefined_table THEN
  NULL;
WHEN unique_violation THEN
  NULL;
END;
$$;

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
  tag_type text;
  target_id text;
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

  DELETE FROM public.community_post_tags WHERE post_id = post.id AND tag_type <> 'skin_type';

  FOR tag IN SELECT * FROM jsonb_array_elements(coalesce(p_tags, '[]'::jsonb))
  LOOP
    tag_type := tag ->> 'type';
    target_id := tag ->> 'target_id';
    IF tag_type IS NULL OR target_id IS NULL OR tag_type = 'skin_type' THEN
      RAISE EXCEPTION 'Each tag must store a type and target ID';
    END IF;
    IF (tag_type || ':' || target_id) = ANY (seen) THEN
      RAISE EXCEPTION 'Duplicate tags are not allowed';
    END IF;
    seen := array_append(seen, tag_type || ':' || target_id);

    IF tag_type = 'product' THEN
      product_count := product_count + 1;
      IF product_count > 5 THEN
        RAISE EXCEPTION 'You can attach a maximum of 5 products per post.';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id::text = target_id AND p.merged_into_id IS NULL) THEN
        RAISE EXCEPTION 'Unknown product tag.';
      END IF;
    ELSIF tag_type = 'routine' THEN
      IF target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1 FROM public.routines r WHERE r.id = target_id::uuid AND r.user_id = uid
      ) THEN
        RAISE EXCEPTION 'Routine ownership validation failed: You can only attach routines you follow or saved.';
      END IF;
      IF EXISTS (SELECT 1 FROM public.routines r WHERE r.id = target_id::uuid AND r.visibility = 'private') THEN
        RAISE EXCEPTION 'Routine privacy validation failed: Cannot attach a private routine.';
      END IF;
    ELSIF tag_type = 'journey' THEN
      IF target_id !~* '^[0-9a-f-]{36}$' OR NOT EXISTS (
        SELECT 1 FROM public.journeys j WHERE j.id = target_id::uuid AND j.visibility = 'public'
      ) THEN
        RAISE EXCEPTION 'Only published journeys can be attached.';
      END IF;
    ELSIF tag_type = 'circle' THEN
      IF target_id !~* '^[0-9a-f-]{36}$' OR NOT public.community_circle_visible(target_id::uuid, uid) THEN
        RAISE EXCEPTION 'That circle is not visible to you.';
      END IF;
    ELSIF tag_type = 'user' THEN
      IF NOT EXISTS (SELECT 1 FROM public.unmask_public_profiles p WHERE p.user_id::text = target_id) THEN
        RAISE EXCEPTION 'Unknown user tag.';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported tag type';
    END IF;

    INSERT INTO public.community_post_tags (post_id, tag_type, target_id, position, usage_duration)
    VALUES (post.id, tag_type, target_id, pos, tag ->> 'usage_duration');
    pos := pos + 1;
    PERFORM public.community_emit_event('tag_attached', post.id, jsonb_build_object('tagType', tag_type, 'targetId', target_id));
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
      -- editing a published post keeps published unless medical review is required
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

CREATE OR REPLACE FUNCTION public.transition_community_post(p_post_id uuid, p_next_status text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post public.community_posts%ROWTYPE;
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post not found';
  END IF;
  IF post.author_id <> uid AND NOT public.community_is_admin() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF NOT public.community_status_allowed(post.status, p_next_status) THEN
    RAISE EXCEPTION 'Invalid status transition from % to %', post.status, p_next_status;
  END IF;
  UPDATE public.community_posts
    SET status = p_next_status, updated_at = now()
    WHERE id = post.id
    RETURNING * INTO post;
  PERFORM public.community_emit_event('post_moderated', post.id, jsonb_build_object('status', p_next_status));
  RETURN public.community_project_post(post.id, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_community_post(p_post_id uuid, p_body text, p_usage_duration text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR post.status <> 'published' THEN
    RAISE EXCEPTION 'Post not found';
  END IF;
  IF char_length(btrim(coalesce(p_body, ''))) < 2 THEN
    RAISE EXCEPTION 'Answer is too short';
  END IF;
  INSERT INTO public.community_post_answers (post_id, author_id, body, usage_duration)
  VALUES (p_post_id, uid, btrim(p_body), nullif(btrim(coalesce(p_usage_duration, '')), ''));

  UPDATE public.community_posts
    SET answer_count = (
      SELECT count(*) FROM public.community_post_answers a
      WHERE a.post_id = p_post_id AND a.author_id <> post.author_id
    ),
    updated_at = now()
    WHERE id = p_post_id;

  PERFORM public.community_emit_event('question_answered', p_post_id, jsonb_build_object('authorId', uid));
  PERFORM public.community_notify(
    post.author_id,
    'question_answered',
    'New answer',
    'Someone answered your post.',
    jsonb_build_object('post_id', p_post_id),
    'question_answered:' || p_post_id::text || ':' || uid::text
  );
  RETURN public.community_project_post(p_post_id, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.react_community_post(p_post_id uuid, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_kind NOT IN ('like', 'share') THEN
    RAISE EXCEPTION 'Invalid reaction';
  END IF;
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR post.status <> 'published' THEN
    RAISE EXCEPTION 'Post not found';
  END IF;
  INSERT INTO public.community_post_reactions (post_id, user_id, kind)
  VALUES (p_post_id, uid, p_kind)
  ON CONFLICT (post_id, user_id, kind) DO NOTHING;
  UPDATE public.community_posts
    SET like_count = (SELECT count(*) FROM public.community_post_reactions r WHERE r.post_id = p_post_id AND r.kind = 'like'),
        share_count = (SELECT count(*) FROM public.community_post_reactions r WHERE r.post_id = p_post_id AND r.kind = 'share'),
        updated_at = now()
    WHERE id = p_post_id;
  PERFORM public.community_emit_event('experience_reacted', p_post_id, jsonb_build_object('kind', p_kind));
  RETURN public.community_project_post(p_post_id, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.fetch_community_feed(p_page integer, p_page_size integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  page integer := GREATEST(coalesce(p_page, 1), 1);
  page_size integer := LEAST(GREATEST(coalesce(p_page_size, 10), 1), 50);
  items jsonb;
  total integer;
BEGIN
  SELECT count(*) INTO total FROM public.community_posts WHERE status = 'published';
  SELECT coalesce(jsonb_agg(public.community_project_post(p.id, false) ORDER BY p.published_at DESC), '[]'::jsonb)
    INTO items
  FROM (
    SELECT id, published_at
    FROM public.community_posts
    WHERE status = 'published'
    ORDER BY published_at DESC NULLS LAST, created_at DESC
    OFFSET (page - 1) * page_size
    LIMIT page_size
  ) p;
  RETURN jsonb_build_object('items', items, 'hasMore', total > page * page_size, 'total', total);
END;
$$;

CREATE OR REPLACE FUNCTION public.fetch_community_post(p_post_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.community_project_post(p_post_id, true);
$$;

CREATE OR REPLACE FUNCTION public.fetch_product_community_posts(p_product_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  posts jsonb;
  routines jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(public.community_project_post(p.id, false) ORDER BY p.published_at DESC), '[]'::jsonb)
    INTO posts
  FROM (
    SELECT DISTINCT cp.id, cp.published_at
    FROM public.community_posts cp
    JOIN public.community_post_tags t ON t.post_id = cp.id
    WHERE cp.status = 'published'
      AND t.tag_type = 'product'
      AND t.target_id = p_product_id
    ORDER BY cp.published_at DESC
  ) p;

  SELECT coalesce(jsonb_agg(public.resolve_community_tag('routine', r.target_id)), '[]'::jsonb)
    INTO routines
  FROM (
    SELECT DISTINCT t.routine_tag.target_id
    FROM public.community_posts cp
    JOIN public.community_post_tags product_tag
      ON product_tag.post_id = cp.id AND product_tag.tag_type = 'product' AND product_tag.target_id = p_product_id
    JOIN public.community_post_tags routine_tag
      ON routine_tag.post_id = cp.id AND routine_tag.tag_type = 'routine'
    WHERE cp.status = 'published'
  ) r
  WHERE (public.resolve_community_tag('routine', r.target_id) ->> 'available') = 'true';

  RETURN jsonb_build_object('posts', posts, 'routines', routines);
END;
$$;

CREATE OR REPLACE FUNCTION public.fetch_my_community_drafts()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(public.community_project_post(p.id, false) ORDER BY p.updated_at DESC)
    FROM public.community_posts p
    WHERE p.author_id = uid AND p.status = 'draft'
  ), '[]'::jsonb);
END;
$$;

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
          AND (q = '' OR lower(p.canonical_name) LIKE '%' || q || '%' OR lower(p.brand_name) LIKE '%' || q || '%')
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
          c.cover_path AS "thumbnailUrl"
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

-- RLS policies: reads follow visibility; writes are RPC-only.
DROP POLICY IF EXISTS community_posts_select ON public.community_posts;
CREATE POLICY community_posts_select ON public.community_posts
  FOR SELECT TO anon, authenticated
  USING (status = 'published' OR author_id = auth.uid() OR public.community_is_admin());

DROP POLICY IF EXISTS community_post_tags_select ON public.community_post_tags;
CREATE POLICY community_post_tags_select ON public.community_post_tags
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id
        AND (p.status = 'published' OR p.author_id = auth.uid() OR public.community_is_admin())
    )
    AND tag_type <> 'skin_type'
  );

DROP POLICY IF EXISTS community_post_skin_select ON public.community_post_skin_snapshots;
CREATE POLICY community_post_skin_select ON public.community_post_skin_snapshots
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id
        AND (
          p.author_id = auth.uid()
          OR public.community_is_admin()
          OR (p.status = 'published' AND p.share_skin_type)
        )
    )
  );

DROP POLICY IF EXISTS community_post_answers_select ON public.community_post_answers;
CREATE POLICY community_post_answers_select ON public.community_post_answers
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id
        AND (p.status = 'published' OR p.author_id = auth.uid() OR public.community_is_admin())
    )
  );

DROP POLICY IF EXISTS community_post_reactions_select ON public.community_post_reactions;
CREATE POLICY community_post_reactions_select ON public.community_post_reactions
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = post_id AND p.status = 'published'
    )
  );

DROP POLICY IF EXISTS community_post_events_select ON public.community_post_events;
CREATE POLICY community_post_events_select ON public.community_post_events
  FOR SELECT TO authenticated
  USING (public.community_is_admin() OR actor_id = auth.uid());

GRANT SELECT ON public.community_posts TO anon, authenticated;
GRANT SELECT ON public.community_post_tags TO anon, authenticated;
GRANT SELECT ON public.community_post_skin_snapshots TO authenticated;
GRANT SELECT ON public.community_post_answers TO anon, authenticated;
GRANT SELECT ON public.community_post_reactions TO anon, authenticated;
GRANT SELECT ON public.community_post_events TO authenticated;

REVOKE ALL ON FUNCTION public.save_community_post(uuid, text, text, jsonb, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_community_post(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.answer_community_post(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.react_community_post(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fetch_community_feed(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fetch_community_post(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fetch_product_community_posts(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fetch_my_community_drafts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_community_tag_targets(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_community_tag(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_project_post(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_emit_event(text, uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_notify(uuid, text, text, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_routine_visible(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_circle_visible(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.community_journey_visible(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.save_community_post(uuid, text, text, jsonb, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_community_post(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.answer_community_post(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.react_community_post(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fetch_community_feed(integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fetch_community_post(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fetch_product_community_posts(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fetch_my_community_drafts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_community_tag_targets(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_community_tag(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_can_read_post(public.community_posts) TO anon, authenticated;
