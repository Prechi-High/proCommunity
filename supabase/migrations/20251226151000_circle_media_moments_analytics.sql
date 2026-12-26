-- Circle identity media, canonical moments, analytics, and audience aggregates.

ALTER TABLE public.circles
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS background_video_path text,
  ADD COLUMN IF NOT EXISTS background_image_path text,
  ADD COLUMN IF NOT EXISTS background_audio_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS guidelines text;

UPDATE public.circles
SET category = topic
WHERE category IS NULL AND topic IS NOT NULL;

ALTER TABLE public.circle_settings
  ADD COLUMN IF NOT EXISTS circle_alerts boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS activity_alerts boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS member_activity_alerts boolean NOT NULL DEFAULT false;

ALTER TABLE public.routine_progress_photos
  ADD COLUMN IF NOT EXISTS circle_id uuid REFERENCES public.circles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS activity_id uuid REFERENCES public.circle_activities (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS journey_id uuid REFERENCES public.journeys (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shared_to_circle boolean NOT NULL DEFAULT false;

-- Canonical moment store. unmask_moments was never created in this project.
-- Circle questions, experiences, and stories stay on circle_content.
CREATE TABLE IF NOT EXISTS public.moments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  circle_id uuid REFERENCES public.circles (id) ON DELETE CASCADE,
  activity_id uuid REFERENCES public.circle_activities (id) ON DELETE SET NULL,
  journey_id uuid REFERENCES public.journeys (id) ON DELETE SET NULL,
  circle_journey_id uuid REFERENCES public.circle_journeys (id) ON DELETE SET NULL,
  routine_id uuid REFERENCES public.routines (id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  shelf_item_id uuid REFERENCES public.shelf_items (id) ON DELETE SET NULL,
  body text,
  styles text[] NOT NULL DEFAULT '{}',
  visibility text NOT NULL DEFAULT 'public',
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT moments_visibility_check CHECK (visibility = ANY (ARRAY['public'::text, 'circle'::text, 'private'::text])),
  CONSTRAINT moments_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'hidden'::text, 'removed'::text])),
  CONSTRAINT moments_circle_visibility CHECK (
    (circle_id IS NOT NULL)
    OR (visibility <> 'circle')
  )
);

CREATE TABLE IF NOT EXISTS public.moment_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moment_id uuid NOT NULL REFERENCES public.moments (id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  media_type text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT moment_media_type_check CHECK (media_type = ANY (ARRAY['image'::text, 'video'::text]))
);

CREATE INDEX IF NOT EXISTS moments_circle_created_idx ON public.moments (circle_id, created_at DESC);
CREATE INDEX IF NOT EXISTS moments_author_created_idx ON public.moments (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS moment_media_moment_idx ON public.moment_media (moment_id, sort_order);

ALTER TABLE public.moments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moment_media ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.moment_readable(p_moment public.moments)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_moment.status <> 'published' THEN
    RETURN p_moment.author_id = auth.uid();
  END IF;
  IF p_moment.author_id = auth.uid() THEN
    RETURN true;
  END IF;
  IF p_moment.visibility = 'private' THEN
    RETURN false;
  END IF;
  IF p_moment.visibility = 'public' THEN
    IF p_moment.circle_id IS NULL THEN
      RETURN true;
    END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.circles c
      WHERE c.id = p_moment.circle_id
        AND c.status = 'active'
        AND c.visibility = 'public'
    );
  END IF;
  IF p_moment.visibility = 'circle' AND p_moment.circle_id IS NOT NULL THEN
    RETURN public.circle_is_active_member(p_moment.circle_id)
      OR public.circle_is_privileged(p_moment.circle_id);
  END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.moment_readable(public.moments) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moment_readable(public.moments) TO anon, authenticated;

CREATE POLICY moments_read ON public.moments
  FOR SELECT TO anon, authenticated
  USING (public.moment_readable(moments));

CREATE POLICY moments_insert ON public.moments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      circle_id IS NULL
      OR public.circle_is_active_member(circle_id)
      OR public.circle_is_privileged(circle_id)
    )
    AND (
      visibility <> 'public'
      OR circle_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.circles c
        WHERE c.id = circle_id AND c.visibility = 'public'
      )
    )
  );

CREATE POLICY moments_update ON public.moments
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR (circle_id IS NOT NULL AND public.circle_is_privileged(circle_id)))
  WITH CHECK (author_id = auth.uid() OR (circle_id IS NOT NULL AND public.circle_is_privileged(circle_id)));

CREATE POLICY moment_media_read ON public.moment_media
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.moments m
      WHERE m.id = moment_id AND public.moment_readable(m)
    )
  );

CREATE POLICY moment_media_write ON public.moment_media
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND m.author_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND m.author_id = auth.uid())
  );

-- Circle-only content must not become public just because visibility says so
-- when the circle itself is private.
DROP POLICY IF EXISTS circle_content_read ON public.circle_content;
CREATE POLICY circle_content_read ON public.circle_content
  FOR SELECT TO authenticated
  USING (
    status = ANY (ARRAY['published'::text, 'expired'::text])
    AND (
      public.circle_is_active_member(circle_id)
      OR public.circle_is_privileged(circle_id)
      OR (
        visibility = 'circle_plus_unmask'
        AND EXISTS (
          SELECT 1 FROM public.circles c
          WHERE c.id = circle_id AND c.visibility = 'public' AND c.status = 'active'
        )
      )
    )
  );

-- Public circle atmosphere media can be read by visitors. Private circle media stays member-only.
DROP POLICY IF EXISTS circle_media_select ON storage.objects;
CREATE POLICY circle_media_select ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'circle-media'
    AND (
      owner = auth.uid()
      OR public.circle_is_active_member((NULLIF(split_part(name, '/', 2), ''))::uuid)
      OR EXISTS (
        SELECT 1 FROM public.circles c
        WHERE c.id = (NULLIF(split_part(name, '/', 2), ''))::uuid
          AND c.status = 'active'
          AND c.visibility = 'public'
      )
    )
  );

CREATE OR REPLACE FUNCTION public.update_circle_identity(
  p_circle_id uuid,
  p_name text,
  p_description text,
  p_category text,
  p_visibility text,
  p_guidelines text,
  p_background_video_path text,
  p_background_image_path text,
  p_background_audio_enabled boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_visibility IS NOT NULL AND p_visibility NOT IN ('public', 'private') THEN
    RAISE EXCEPTION 'Invalid visibility';
  END IF;
  IF p_name IS NOT NULL AND length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Circle name is too short';
  END IF;

  UPDATE public.circles
  SET
    name = coalesce(nullif(trim(p_name), ''), name),
    description = coalesce(p_description, description),
    category = coalesce(p_category, category),
    topic = coalesce(p_category, topic),
    visibility = coalesce(p_visibility, visibility),
    guidelines = coalesce(p_guidelines, guidelines),
    background_video_path = CASE WHEN p_background_video_path IS NULL THEN background_video_path ELSE nullif(p_background_video_path, '') END,
    background_image_path = CASE WHEN p_background_image_path IS NULL THEN background_image_path ELSE nullif(p_background_image_path, '') END,
    cover_path = CASE WHEN p_background_image_path IS NULL THEN cover_path ELSE nullif(p_background_image_path, '') END,
    background_audio_enabled = coalesce(p_background_audio_enabled, background_audio_enabled),
    updated_at = now()
  WHERE id = p_circle_id;

  RETURN p_circle_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_circle_identity(uuid, text, text, text, text, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_circle_identity(uuid, text, text, text, text, text, text, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_circle_analytics(p_circle_id uuid, p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.get_circle_analytics(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_analytics(uuid, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_circle_audience_insights(p_circle_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_members integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT count(*) INTO v_members
  FROM public.circle_members
  WHERE circle_id = p_circle_id AND status = 'active';

  RETURN jsonb_build_object(
    'memberCount', v_members,
    'skinTypes', coalesce((
      SELECT jsonb_agg(jsonb_build_object('skinType', skin_type, 'count', n, 'percent', round((n::numeric / greatest(v_members, 1)) * 100)) ORDER BY n DESC)
      FROM (
        SELECT coalesce(nullif(p.skin_type, ''), 'unknown') AS skin_type, count(*)::integer AS n
        FROM public.circle_members m
        LEFT JOIN public.profiles p ON p.id = m.user_id
        WHERE m.circle_id = p_circle_id AND m.status = 'active'
        GROUP BY 1
      ) s
    ), '[]'::jsonb),
    'popularProducts', coalesce((
      SELECT jsonb_agg(jsonb_build_object('productId', product_id, 'name', name, 'brand', brand, 'members', members) ORDER BY members DESC)
      FROM (
        SELECT pr.id AS product_id, pr.canonical_name AS name, pr.brand_name AS brand, count(DISTINCT si.user_id)::integer AS members
        FROM public.circle_members m
        JOIN public.shelf_items si ON si.user_id = m.user_id
        JOIN public.product_variants pv ON pv.id = si.variant_id
        JOIN public.products pr ON pr.id = pv.product_id
        WHERE m.circle_id = p_circle_id AND m.status = 'active'
        GROUP BY pr.id, pr.canonical_name, pr.brand_name
        ORDER BY members DESC
        LIMIT 8
      ) p
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_circle_audience_insights(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_audience_insights(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_circle_member_directory(p_circle_id uuid, p_search text DEFAULT NULL)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  avatar_url text,
  role text,
  status text,
  joined_at timestamptz,
  checkin_count integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
      SELECT count(*)::integer
      FROM public.circle_checkins ch
      JOIN public.circle_activities a ON a.id = ch.activity_id
      WHERE a.circle_id = p_circle_id AND ch.user_id = m.user_id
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
$$;

REVOKE ALL ON FUNCTION public.get_circle_member_directory(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_member_directory(uuid, text) TO authenticated;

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
  v_participation uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_journey FROM public.circle_journeys WHERE id = p_circle_journey_id;
  IF NOT FOUND OR v_journey.status NOT IN ('scheduled', 'active') THEN
    RAISE EXCEPTION 'Journey is not open';
  END IF;
  IF NOT public.circle_is_active_member(v_journey.circle_id) THEN
    RAISE EXCEPTION 'Join the circle first';
  END IF;
  IF v_journey.routine_policy = 'required' AND p_circle_routine_id IS NULL AND v_journey.linked_circle_routine_id IS NULL THEN
    RAISE EXCEPTION 'This journey requires a routine';
  END IF;

  SELECT p.journey_id INTO v_personal
  FROM public.circle_journey_participations p
  WHERE p.circle_journey_id = v_journey.id AND p.user_id = v_uid AND p.status = 'active'
  LIMIT 1;
  IF v_personal IS NOT NULL THEN
    RETURN v_personal;
  END IF;

  INSERT INTO public.journeys (user_id, title, description, focus, target_type, target_value, status, circle_id, circle_journey_id, visibility)
  VALUES (
    v_uid,
    v_journey.title,
    v_journey.description,
    coalesce(v_journey.focus, '[]'::jsonb),
    CASE WHEN v_journey.target_type IN ('weeks', 'date', 'none') THEN v_journey.target_type ELSE 'none' END,
    v_journey.target_value,
    'active',
    v_journey.circle_id,
    v_journey.id,
    'circle'
  )
  RETURNING id INTO v_personal;

  INSERT INTO public.circle_journey_participations (circle_journey_id, user_id, journey_id, status, joined_at, metadata)
  VALUES (
    v_journey.id,
    v_uid,
    v_personal,
    'active',
    now(),
    jsonb_build_object('circle_routine_id', coalesce(p_circle_routine_id, v_journey.linked_circle_routine_id))
  )
  RETURNING id INTO v_participation;

  RETURN v_personal;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS circle_journey_participations_one_active
  ON public.circle_journey_participations (circle_journey_id, user_id)
  WHERE status = 'active';

REVOKE ALL ON FUNCTION public.join_circle_journey_program(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_circle_journey_program(uuid, uuid) TO authenticated;
