-- Several write policies accepted any row whose author/creator column matched the
-- caller, which let non-members write into any circle. circle_members also allowed
-- a user to change their own role or approve their own pending request.

-- ---------------------------------------------------------------------------
-- Membership and circle ownership columns cannot be changed through the API.
-- SECURITY DEFINER RPCs run as the function owner and are not affected.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_circle_member_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.circle_id <> OLD.circle_id
      OR NEW.user_id <> OLD.user_id
      OR NEW.role <> OLD.role
      OR OLD.user_id <> auth.uid()
      OR NEW.status <> 'left'
      OR OLD.status NOT IN ('active', 'pending')
      OR OLD.role = 'owner'
    THEN
      RAISE EXCEPTION 'Membership changes must go through the circle functions';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS circle_members_guard ON public.circle_members;
CREATE TRIGGER circle_members_guard
BEFORE UPDATE ON public.circle_members
FOR EACH ROW EXECUTE FUNCTION public.guard_circle_member_update();

CREATE OR REPLACE FUNCTION public.guard_circle_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.id <> OLD.id OR NEW.owner_id <> OLD.owner_id OR NEW.member_count <> OLD.member_count THEN
      RAISE EXCEPTION 'That circle field cannot be edited directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS circles_guard ON public.circles;
CREATE TRIGGER circles_guard
BEFORE UPDATE ON public.circles
FOR EACH ROW EXECUTE FUNCTION public.guard_circle_update();

-- ---------------------------------------------------------------------------
-- Creator-managed tables require an active owner or moderator.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS circle_activities_creator_write ON public.circle_activities;
CREATE POLICY circle_activities_creator_write ON public.circle_activities
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id));

DROP POLICY IF EXISTS circle_journeys_creator_write ON public.circle_journeys;
CREATE POLICY circle_journeys_creator_write ON public.circle_journeys
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id) AND creator_user_id IS NOT NULL);

DROP POLICY IF EXISTS circle_routines_creator_write ON public.circle_routines;
CREATE POLICY circle_routines_creator_write ON public.circle_routines
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id));

DROP POLICY IF EXISTS circle_journey_routines_write ON public.circle_journey_routines;
CREATE POLICY circle_journey_routines_write ON public.circle_journey_routines
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id AND public.circle_is_privileged(j.circle_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.circle_journeys j
      JOIN public.circle_routines r ON r.id = circle_routine_id
      WHERE j.id = circle_journey_id
        AND r.circle_id = j.circle_id
        AND public.circle_is_privileged(j.circle_id)
    )
  );

DROP POLICY IF EXISTS circle_goals_owner ON public.circle_routine_goals;
CREATE POLICY circle_goals_owner ON public.circle_routine_goals
  FOR ALL TO authenticated
  USING (public.circle_is_privileged(circle_id))
  WITH CHECK (public.circle_is_privileged(circle_id) AND creator_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Member writes require membership.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS circle_content_author_write ON public.circle_content;
CREATE POLICY circle_content_author_write ON public.circle_content
  FOR ALL TO authenticated
  USING (
    (author_id = auth.uid() AND public.circle_is_active_member(circle_id))
    OR public.circle_is_privileged(circle_id)
  )
  WITH CHECK (
    (author_id = auth.uid() AND public.circle_is_active_member(circle_id))
    OR public.circle_is_privileged(circle_id)
  );

DROP POLICY IF EXISTS circle_content_media_read ON public.circle_content_media;
CREATE POLICY circle_content_media_read ON public.circle_content_media
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.circle_content cc WHERE cc.id = content_id));

DROP POLICY IF EXISTS circle_activity_members_self_write ON public.circle_activity_members;
CREATE POLICY circle_activity_members_self_write ON public.circle_activity_members
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.circle_activities a
      WHERE a.id = activity_id AND public.circle_is_active_member(a.circle_id)
    )
  );

DROP POLICY IF EXISTS circle_checkins_self_insert ON public.circle_checkins;
CREATE POLICY circle_checkins_self_insert ON public.circle_checkins
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.circle_activities a
      WHERE a.id = activity_id AND public.circle_is_active_member(a.circle_id)
    )
  );

DROP POLICY IF EXISTS circle_journey_participations_owner ON public.circle_journey_participations;
CREATE POLICY circle_journey_participations_read ON public.circle_journey_participations
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id AND public.circle_is_privileged(j.circle_id)
    )
  );
CREATE POLICY circle_journey_participations_write ON public.circle_journey_participations
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id AND public.circle_is_active_member(j.circle_id)
    )
  );

DROP POLICY IF EXISTS moments_update ON public.moments;
CREATE POLICY moments_update ON public.moments
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR (circle_id IS NOT NULL AND public.circle_is_privileged(circle_id)))
  WITH CHECK (
    (
      author_id = auth.uid()
      AND (circle_id IS NULL OR public.circle_is_active_member(circle_id))
      AND (
        visibility <> 'public'
        OR circle_id IS NULL
        OR EXISTS (SELECT 1 FROM public.circles c WHERE c.id = circle_id AND c.visibility = 'public')
      )
    )
    OR (circle_id IS NOT NULL AND public.circle_is_privileged(circle_id))
  );

-- A moment may only reference the author's own journey, routine and shelf item,
-- and activities or programs that belong to the same circle.
CREATE OR REPLACE FUNCTION public.validate_moment_references()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.journey_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.journeys WHERE id = NEW.journey_id AND user_id = NEW.author_id
  ) THEN
    RAISE EXCEPTION 'You can only attach your own journey';
  END IF;
  IF NEW.routine_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.routines WHERE id = NEW.routine_id AND user_id = NEW.author_id
  ) THEN
    RAISE EXCEPTION 'You can only attach your own routine';
  END IF;
  IF NEW.shelf_item_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.shelf_items WHERE id = NEW.shelf_item_id AND user_id = NEW.author_id
  ) THEN
    RAISE EXCEPTION 'You can only attach your own shelf item';
  END IF;
  IF NEW.activity_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_activities WHERE id = NEW.activity_id AND circle_id = NEW.circle_id
  ) THEN
    RAISE EXCEPTION 'That activity is not part of this circle';
  END IF;
  IF NEW.circle_journey_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_journeys WHERE id = NEW.circle_journey_id AND circle_id = NEW.circle_id
  ) THEN
    RAISE EXCEPTION 'That journey is not part of this circle';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS moments_validate ON public.moments;
CREATE TRIGGER moments_validate
BEFORE INSERT OR UPDATE ON public.moments
FOR EACH ROW EXECUTE FUNCTION public.validate_moment_references();

-- ---------------------------------------------------------------------------
-- Storage: a public circle only exposes its identity media and public moments,
-- not every object stored under its folder.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.circle_media_readable(p_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_segment text := split_part(p_name, '/', 2);
  v_circle uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.moment_media mm
    JOIN public.moments m ON m.id = mm.moment_id
    WHERE mm.storage_path = p_name AND public.moment_readable(m)
  ) THEN
    RETURN true;
  END IF;

  IF v_segment !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  v_circle := v_segment::uuid;

  IF EXISTS (
    SELECT 1 FROM public.circles c
    WHERE c.id = v_circle AND c.status = 'active' AND c.visibility = 'public'
      AND p_name IN (c.background_video_path, c.background_image_path, c.cover_path, c.avatar_path)
  ) THEN
    RETURN true;
  END IF;

  IF NOT public.circle_is_active_member(v_circle) THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (
    SELECT 1 FROM public.moment_media mm
    JOIN public.moments m ON m.id = mm.moment_id
    WHERE mm.storage_path = p_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.circle_media_readable(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_media_readable(text) TO anon, authenticated;

DROP POLICY IF EXISTS circle_media_select ON storage.objects;
CREATE POLICY circle_media_select ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'circle-media'
    AND (owner = auth.uid() OR public.circle_media_readable(name))
  );

-- ---------------------------------------------------------------------------
-- Journey programs: the chosen routine must belong to the journey.
-- ---------------------------------------------------------------------------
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
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_journey FROM public.circle_journeys WHERE id = p_circle_journey_id;
  IF NOT FOUND OR v_journey.status NOT IN ('scheduled', 'active') THEN
    RAISE EXCEPTION 'Journey is not open';
  END IF;
  IF v_journey.end_at IS NOT NULL AND v_journey.end_at < now() THEN
    RAISE EXCEPTION 'This journey has ended';
  END IF;
  IF NOT public.circle_is_active_member(v_journey.circle_id) THEN
    RAISE EXCEPTION 'Join the circle first';
  END IF;
  IF p_circle_routine_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_journey_routines
    WHERE circle_journey_id = v_journey.id AND circle_routine_id = p_circle_routine_id
  ) AND p_circle_routine_id IS DISTINCT FROM v_journey.linked_circle_routine_id THEN
    RAISE EXCEPTION 'That routine is not part of this journey';
  END IF;

  SELECT p.journey_id INTO v_personal
  FROM public.circle_journey_participations p
  JOIN public.journeys j ON j.id = p.journey_id AND j.status = 'active'
  WHERE p.circle_journey_id = v_journey.id AND p.user_id = v_uid AND p.status = 'active'
  LIMIT 1;
  IF v_personal IS NOT NULL THEN
    RETURN v_personal;
  END IF;

  UPDATE public.circle_journey_participations
  SET status = 'ended', left_at = now(), updated_at = now()
  WHERE circle_journey_id = v_journey.id AND user_id = v_uid AND status = 'active';

  INSERT INTO public.journeys (user_id, title, description, focus, target_type, target_value, target_end_at, status, circle_id, circle_journey_id, visibility)
  VALUES (
    v_uid,
    v_journey.title,
    coalesce(v_journey.goal, v_journey.description),
    coalesce(v_journey.focus, '[]'::jsonb),
    CASE WHEN v_journey.target_type IN ('weeks', 'date', 'none') THEN v_journey.target_type ELSE 'none' END,
    v_journey.target_value,
    v_journey.end_at,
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
    jsonb_build_object('circle_routine_id', p_circle_routine_id)
  );

  RETURN v_personal;
END;
$$;
