-- Unmask Circles — RLS, helpers, RPCs (blueprint §8–10)

-- ---------------------------------------------------------------------------
-- Helpers (security invoker — used inside policies)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.circle_is_active_member(p_circle_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.circle_members cm
    WHERE cm.circle_id = p_circle_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.circle_is_privileged(p_circle_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.circle_members cm
    WHERE cm.circle_id = p_circle_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'
      AND cm.role IN ('owner', 'moderator')
  );
$$;

CREATE OR REPLACE FUNCTION public.circle_can_read_content(p_content_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.circle_content cc
    JOIN public.circles c ON c.id = cc.circle_id
    WHERE cc.id = p_content_id
      AND cc.status IN ('published', 'expired')
      AND (
        cc.visibility = 'circle_plus_unmask'
        OR public.circle_is_active_member(cc.circle_id)
        OR (c.visibility = 'public' AND cc.type = 'story' AND cc.visibility = 'circle_plus_unmask')
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_activity_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_content_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_content_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_content_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_featured_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_notifications ENABLE ROW LEVEL SECURITY;

-- circles
DROP POLICY IF EXISTS circles_public_read ON public.circles;
CREATE POLICY circles_public_read ON public.circles
  FOR SELECT TO authenticated
  USING (
    status = 'active'
    AND (visibility = 'public' OR public.circle_is_active_member(id) OR owner_id = auth.uid())
  );

DROP POLICY IF EXISTS circles_owner_update ON public.circles;
CREATE POLICY circles_owner_update ON public.circles
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.circle_is_privileged(id))
  WITH CHECK (owner_id = auth.uid() OR public.circle_is_privileged(id));

-- circle_members
DROP POLICY IF EXISTS circle_members_read ON public.circle_members;
CREATE POLICY circle_members_read ON public.circle_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.circle_is_active_member(circle_id)
    OR public.circle_is_privileged(circle_id)
  );

DROP POLICY IF EXISTS circle_members_self_update ON public.circle_members;
CREATE POLICY circle_members_self_update ON public.circle_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.circle_is_privileged(circle_id))
  WITH CHECK (user_id = auth.uid() OR public.circle_is_privileged(circle_id));

-- circle_settings
DROP POLICY IF EXISTS circle_settings_read ON public.circle_settings;
CREATE POLICY circle_settings_read ON public.circle_settings
  FOR SELECT TO authenticated
  USING (public.circle_is_active_member(circle_id) OR public.circle_is_privileged(circle_id));

DROP POLICY IF EXISTS circle_settings_privileged_write ON public.circle_settings;
CREATE POLICY circle_settings_privileged_write ON public.circle_settings
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id));

-- circle_activities
DROP POLICY IF EXISTS circle_activities_read ON public.circle_activities;
CREATE POLICY circle_activities_read ON public.circle_activities
  FOR SELECT TO authenticated
  USING (
    public.circle_is_active_member(circle_id)
    OR EXISTS (
      SELECT 1 FROM public.circles c
      WHERE c.id = circle_activities.circle_id
        AND c.visibility = 'public'
        AND c.status = 'active'
        AND circle_activities.status IN ('scheduled', 'active', 'completed')
    )
  );

DROP POLICY IF EXISTS circle_activities_creator_write ON public.circle_activities;
CREATE POLICY circle_activities_creator_write ON public.circle_activities
  FOR ALL TO authenticated
  USING (creator_id = auth.uid() OR public.circle_is_privileged(circle_id))
  WITH CHECK (creator_id = auth.uid() OR public.circle_is_privileged(circle_id));

-- circle_activity_members
DROP POLICY IF EXISTS circle_activity_members_read ON public.circle_activity_members;
CREATE POLICY circle_activity_members_read ON public.circle_activity_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_activities ca
      WHERE ca.id = circle_activity_members.activity_id
        AND public.circle_is_active_member(ca.circle_id)
    )
  );

DROP POLICY IF EXISTS circle_activity_members_self_write ON public.circle_activity_members;
CREATE POLICY circle_activity_members_self_write ON public.circle_activity_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS circle_activity_members_self_update ON public.circle_activity_members;
CREATE POLICY circle_activity_members_self_update ON public.circle_activity_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- circle_content
DROP POLICY IF EXISTS circle_content_read ON public.circle_content;
CREATE POLICY circle_content_read ON public.circle_content
  FOR SELECT TO authenticated
  USING (
    status IN ('published', 'expired')
    AND (
      visibility = 'circle_plus_unmask'
      OR public.circle_is_active_member(circle_id)
    )
  );

DROP POLICY IF EXISTS circle_content_author_write ON public.circle_content;
CREATE POLICY circle_content_author_write ON public.circle_content
  FOR ALL TO authenticated
  USING (author_id = auth.uid() OR public.circle_is_privileged(circle_id))
  WITH CHECK (author_id = auth.uid() OR public.circle_is_privileged(circle_id));

-- circle_content_media (via content)
DROP POLICY IF EXISTS circle_content_media_read ON public.circle_content_media;
CREATE POLICY circle_content_media_read ON public.circle_content_media
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_content cc
      WHERE cc.id = circle_content_media.content_id
        AND cc.status IN ('published', 'expired')
        AND (
          cc.visibility = 'circle_plus_unmask'
          OR public.circle_is_active_member(cc.circle_id)
        )
    )
  );

DROP POLICY IF EXISTS circle_content_media_author_write ON public.circle_content_media;
CREATE POLICY circle_content_media_author_write ON public.circle_content_media
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_content cc
      WHERE cc.id = circle_content_media.content_id
        AND (cc.author_id = auth.uid() OR public.circle_is_privileged(cc.circle_id))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.circle_content cc
      WHERE cc.id = circle_content_media.content_id
        AND (cc.author_id = auth.uid() OR public.circle_is_privileged(cc.circle_id))
    )
  );

-- reactions
DROP POLICY IF EXISTS circle_content_reactions_rw ON public.circle_content_reactions;
CREATE POLICY circle_content_reactions_rw ON public.circle_content_reactions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND public.circle_can_read_content(content_id)
    AND public.circle_is_active_member((
      SELECT circle_id FROM public.circle_content WHERE id = content_id
    ))
  );

-- replies
DROP POLICY IF EXISTS circle_content_replies_read ON public.circle_content_replies;
CREATE POLICY circle_content_replies_read ON public.circle_content_replies
  FOR SELECT TO authenticated
  USING (public.circle_can_read_content(content_id));

DROP POLICY IF EXISTS circle_content_replies_write ON public.circle_content_replies;
CREATE POLICY circle_content_replies_write ON public.circle_content_replies
  FOR ALL TO authenticated
  USING (author_id = auth.uid() OR public.circle_is_privileged((
    SELECT circle_id FROM public.circle_content WHERE id = content_id
  )))
  WITH CHECK (
    author_id = auth.uid()
    AND public.circle_is_active_member((
      SELECT circle_id FROM public.circle_content WHERE id = content_id
    ))
  );

-- checkins
DROP POLICY IF EXISTS circle_checkins_read ON public.circle_checkins;
CREATE POLICY circle_checkins_read ON public.circle_checkins
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_activities ca
      WHERE ca.id = circle_checkins.activity_id
        AND public.circle_is_active_member(ca.circle_id)
    )
  );

DROP POLICY IF EXISTS circle_checkins_self_insert ON public.circle_checkins;
CREATE POLICY circle_checkins_self_insert ON public.circle_checkins
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- featured
DROP POLICY IF EXISTS circle_featured_read ON public.circle_featured_activities;
CREATE POLICY circle_featured_read ON public.circle_featured_activities
  FOR SELECT TO authenticated
  USING (
    public.circle_is_active_member(circle_id)
    OR EXISTS (
      SELECT 1 FROM public.circles c WHERE c.id = circle_id AND c.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS circle_featured_owner_write ON public.circle_featured_activities;
CREATE POLICY circle_featured_owner_write ON public.circle_featured_activities
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id));

-- reports
DROP POLICY IF EXISTS circle_reports_insert ON public.circle_reports;
CREATE POLICY circle_reports_insert ON public.circle_reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid());

DROP POLICY IF EXISTS circle_reports_read ON public.circle_reports;
CREATE POLICY circle_reports_read ON public.circle_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.circle_is_privileged(circle_id));

-- notifications
DROP POLICY IF EXISTS circle_notifications_self ON public.circle_notifications;
CREATE POLICY circle_notifications_self ON public.circle_notifications
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Storage policies for circle-media
DROP POLICY IF EXISTS circle_media_select ON storage.objects;
CREATE POLICY circle_media_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'circle-media'
    AND (
      owner = auth.uid()
      OR public.circle_is_active_member(
        NULLIF(split_part(name, '/', 2), '')::uuid
      )
    )
  );

DROP POLICY IF EXISTS circle_media_insert ON storage.objects;
CREATE POLICY circle_media_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'circle-media'
    AND owner = auth.uid()
    AND strpos(name, '..') = 0
  );

DROP POLICY IF EXISTS circle_media_update ON storage.objects;
CREATE POLICY circle_media_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'circle-media' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'circle-media' AND owner = auth.uid());

DROP POLICY IF EXISTS circle_media_delete ON storage.objects;
CREATE POLICY circle_media_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'circle-media' AND owner = auth.uid());

-- ---------------------------------------------------------------------------
-- RPCs (SECURITY DEFINER with auth.uid() guard)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_circle(
  p_name text,
  p_description text DEFAULT NULL,
  p_tagline text DEFAULT NULL,
  p_topic text DEFAULT NULL,
  p_visibility text DEFAULT 'private',
  p_cover_path text DEFAULT NULL,
  p_avatar_path text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_circle_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Circle name is too short';
  END IF;

  INSERT INTO public.circles (
    owner_id, name, description, tagline, topic, visibility, cover_path, avatar_path
  )
  VALUES (
    v_uid,
    trim(p_name),
    p_description,
    p_tagline,
    p_topic,
    coalesce(p_visibility, 'private'),
    p_cover_path,
    p_avatar_path
  )
  RETURNING id INTO v_circle_id;

  INSERT INTO public.circle_settings (circle_id) VALUES (v_circle_id);

  INSERT INTO public.circle_members (circle_id, user_id, role, status, joined_at, approved_at)
  VALUES (v_circle_id, v_uid, 'owner', 'active', now(), now());

  RETURN v_circle_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_public_circle(p_circle_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_vis text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT visibility INTO v_vis FROM public.circles
  WHERE id = p_circle_id AND status = 'active';
  IF v_vis IS NULL THEN RAISE EXCEPTION 'Circle not found'; END IF;
  IF v_vis <> 'public' THEN RAISE EXCEPTION 'Circle is not public'; END IF;

  INSERT INTO public.circle_members (circle_id, user_id, role, status, joined_at, approved_at)
  VALUES (p_circle_id, v_uid, 'member', 'active', now(), now())
  ON CONFLICT (circle_id, user_id) DO UPDATE
    SET status = 'active',
        left_at = NULL,
        joined_at = coalesce(circle_members.joined_at, now()),
        approved_at = now(),
        updated_at = now()
  WHERE circle_members.status IN ('left', 'pending');

  UPDATE public.circles SET member_count = (
    SELECT count(*)::integer FROM public.circle_members
    WHERE circle_id = p_circle_id AND status = 'active'
  ), updated_at = now()
  WHERE id = p_circle_id;

  RETURN 'joined';
END;
$$;

CREATE OR REPLACE FUNCTION public.request_to_join_circle(p_circle_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_vis text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT visibility INTO v_vis FROM public.circles
  WHERE id = p_circle_id AND status = 'active';
  IF v_vis IS NULL THEN RAISE EXCEPTION 'Circle not found'; END IF;

  IF v_vis = 'public' THEN
    RETURN public.join_public_circle(p_circle_id);
  END IF;

  INSERT INTO public.circle_members (circle_id, user_id, role, status)
  VALUES (p_circle_id, v_uid, 'member', 'pending')
  ON CONFLICT (circle_id, user_id) DO UPDATE
    SET status = 'pending', updated_at = now()
  WHERE circle_members.status IN ('left', 'removed');

  RETURN 'pending';
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_circle_join_request(
  p_circle_id uuid,
  p_user_id uuid,
  p_approve boolean DEFAULT true
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_approve THEN
    UPDATE public.circle_members
    SET status = 'active', approved_at = now(), joined_at = coalesce(joined_at, now()), updated_at = now()
    WHERE circle_id = p_circle_id AND user_id = p_user_id AND status = 'pending';
  ELSE
    UPDATE public.circle_members
    SET status = 'removed', updated_at = now()
    WHERE circle_id = p_circle_id AND user_id = p_user_id AND status = 'pending';
  END IF;

  UPDATE public.circles SET member_count = (
    SELECT count(*)::integer FROM public.circle_members
    WHERE circle_id = p_circle_id AND status = 'active'
  ), updated_at = now()
  WHERE id = p_circle_id;

  RETURN CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_circle_activity(
  p_circle_id uuid,
  p_type text,
  p_title text,
  p_description text DEFAULT NULL,
  p_start_at timestamptz DEFAULT NULL,
  p_end_at timestamptz DEFAULT NULL,
  p_status text DEFAULT 'draft',
  p_journey_id uuid DEFAULT NULL,
  p_routine_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL,
  p_circle_journey_id uuid DEFAULT NULL,
  p_participation_mode text DEFAULT 'open'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_activity_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not authorized to create activities';
  END IF;

  IF p_journey_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.journeys j WHERE j.id = p_journey_id AND j.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Journey not accessible';
  END IF;

  IF p_routine_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.routines r WHERE r.id = p_routine_id AND r.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Routine not accessible';
  END IF;

  INSERT INTO public.circle_activities (
    circle_id, creator_id, type, title, description, start_at, end_at, status,
    journey_id, routine_id, product_id, circle_journey_id, participation_mode
  )
  VALUES (
    p_circle_id, v_uid, p_type, trim(p_title), p_description, p_start_at, p_end_at,
    coalesce(p_status, 'draft'),
    p_journey_id, p_routine_id, p_product_id, p_circle_journey_id,
    coalesce(p_participation_mode, 'open')
  )
  RETURNING id INTO v_activity_id;

  RETURN v_activity_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_circle_activity(p_activity_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_circle_id uuid;
  v_status text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT circle_id, status INTO v_circle_id, v_status
  FROM public.circle_activities WHERE id = p_activity_id;
  IF v_circle_id IS NULL THEN RAISE EXCEPTION 'Activity not found'; END IF;
  IF v_status NOT IN ('scheduled', 'active') THEN
    RAISE EXCEPTION 'Activity is not joinable';
  END IF;
  IF NOT public.circle_is_active_member(v_circle_id) THEN
    RAISE EXCEPTION 'Circle membership required';
  END IF;

  INSERT INTO public.circle_activity_members (activity_id, user_id, status)
  VALUES (p_activity_id, v_uid, 'active')
  ON CONFLICT (activity_id, user_id) DO UPDATE
    SET status = 'active', joined_at = now()
  WHERE circle_activity_members.status = 'left';

  RETURN p_activity_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_in_activity(
  p_activity_id uuid,
  p_checkin_date date DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_circle_id uuid;
  v_id uuid;
  v_date date := coalesce(p_checkin_date, (timezone('utc', now()))::date);
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT circle_id INTO v_circle_id FROM public.circle_activities WHERE id = p_activity_id;
  IF v_circle_id IS NULL THEN RAISE EXCEPTION 'Activity not found'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.circle_activity_members
    WHERE activity_id = p_activity_id AND user_id = v_uid AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Join activity before check-in';
  END IF;

  INSERT INTO public.circle_checkins (activity_id, user_id, checkin_date, note)
  VALUES (p_activity_id, v_uid, v_date, p_note)
  ON CONFLICT (activity_id, user_id, checkin_date)
  DO UPDATE SET note = excluded.note, status = 'completed'
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_circle_content(
  p_circle_id uuid,
  p_type text,
  p_body text DEFAULT NULL,
  p_activity_id uuid DEFAULT NULL,
  p_visibility text DEFAULT 'circle_only',
  p_journey_id uuid DEFAULT NULL,
  p_routine_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_content_id uuid;
  v_ttl_hours integer := 24;
  v_expires timestamptz;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.circle_is_active_member(p_circle_id) THEN
    RAISE EXCEPTION 'Circle membership required';
  END IF;

  IF p_activity_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.circle_activities ca
      WHERE ca.id = p_activity_id AND ca.circle_id = p_circle_id
    ) THEN
      RAISE EXCEPTION 'Activity does not belong to circle';
    END IF;
  END IF;

  SELECT coalesce(cs.story_ttl_hours, 24) INTO v_ttl_hours
  FROM public.circle_settings cs WHERE cs.circle_id = p_circle_id;

  IF p_type = 'story' THEN
    v_expires := now() + (v_ttl_hours || ' hours')::interval;
  ELSE
    v_expires := NULL;
  END IF;

  INSERT INTO public.circle_content (
    circle_id, activity_id, author_id, type, visibility, body, status,
    journey_id, routine_id, product_id, expires_at
  )
  VALUES (
    p_circle_id, p_activity_id, v_uid, p_type,
    coalesce(p_visibility, 'circle_only'),
    p_body, 'published',
    p_journey_id, p_routine_id, p_product_id,
    v_expires
  )
  RETURNING id INTO v_content_id;

  RETURN v_content_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_story_as_moment(p_story_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_story public.circle_content%ROWTYPE;
  v_moment_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_story FROM public.circle_content
  WHERE id = p_story_id AND type = 'story' AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Story not found or not active'; END IF;
  IF v_story.author_id <> v_uid AND NOT public.circle_is_privileged(v_story.circle_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.circle_content (
    circle_id, activity_id, author_id, type, visibility, body, status,
    journey_id, routine_id, product_id
  )
  VALUES (
    v_story.circle_id, v_story.activity_id, v_uid, 'moment',
    v_story.visibility, v_story.body, 'published',
    v_story.journey_id, v_story.routine_id, v_story.product_id
  )
  RETURNING id INTO v_moment_id;

  INSERT INTO public.circle_content_media (
    content_id, storage_path, media_type, width, height, duration_ms, sort_order
  )
  SELECT v_moment_id, storage_path, media_type, width, height, duration_ms, sort_order
  FROM public.circle_content_media
  WHERE content_id = p_story_id;

  RETURN v_moment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.feature_circle_activity(
  p_circle_id uuid,
  p_activity_id uuid,
  p_sort_order integer DEFAULT 0,
  p_feature boolean DEFAULT true
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.circle_activities
    WHERE id = p_activity_id AND circle_id = p_circle_id
  ) THEN
    RAISE EXCEPTION 'Activity not in circle';
  END IF;

  IF p_feature THEN
    INSERT INTO public.circle_featured_activities (circle_id, activity_id, sort_order)
    VALUES (p_circle_id, p_activity_id, p_sort_order)
    ON CONFLICT (circle_id, activity_id) DO UPDATE
      SET sort_order = excluded.sort_order, featured_at = now();
  ELSE
    DELETE FROM public.circle_featured_activities
    WHERE circle_id = p_circle_id AND activity_id = p_activity_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_circle_stories()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.circle_content
  SET status = 'expired', updated_at = now()
  WHERE type = 'story'
    AND status = 'published'
    AND expires_at IS NOT NULL
    AND expires_at <= now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.create_circle FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_public_circle FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_to_join_circle FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_circle_join_request FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_circle_activity FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_circle_activity FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_in_activity FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_circle_content FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_story_as_moment FROM PUBLIC;
REVOKE ALL ON FUNCTION public.feature_circle_activity FROM PUBLIC;
REVOKE ALL ON FUNCTION public.expire_circle_stories FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_circle TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_public_circle TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_to_join_circle TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_circle_join_request TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_circle_activity TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_circle_activity TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_activity TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_circle_content TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_story_as_moment TO authenticated;
GRANT EXECUTE ON FUNCTION public.feature_circle_activity TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_circle_stories TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.circles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_activities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_activity_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_content TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_content_media TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_content_reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_content_replies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_checkins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_featured_activities TO authenticated;
GRANT SELECT, INSERT ON public.circle_reports TO authenticated;
GRANT SELECT, UPDATE ON public.circle_notifications TO authenticated;