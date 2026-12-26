-- Progress maths is shared with journey statistics, which need it for other
-- people's routines. The core takes the owner explicitly and is not callable
-- by clients; get_routine_progress keeps the ownership check.
DO $do$
DECLARE
  v_def text := pg_get_functiondef('public.get_routine_progress(uuid)'::regprocedure);
BEGIN
  IF position('routine_progress_core' IN v_def) = 0 THEN
    v_def := replace(v_def, 'public.get_routine_progress(p_routine_id uuid)', 'public.routine_progress_core(p_routine_id uuid, p_user_id uuid)');
    v_def := replace(v_def, 'user_id = auth.uid()', 'user_id = p_user_id');
    EXECUTE v_def;
  END IF;
END
$do$;

REVOKE ALL ON FUNCTION public.routine_progress_core(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_routine_progress(p_routine_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.routine_progress_core(p_routine_id, auth.uid());
$$;

-- Owner-only moderator promotion and demotion.
CREATE OR REPLACE FUNCTION public.set_circle_member_role(p_circle_id uuid, p_user_id uuid, p_role text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.circles c WHERE c.id = p_circle_id AND c.owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the owner can change roles';
  END IF;
  IF p_role NOT IN ('member', 'moderator') THEN
    RAISE EXCEPTION 'Unsupported role';
  END IF;
  UPDATE public.circle_members
  SET role = p_role, updated_at = now()
  WHERE circle_id = p_circle_id AND user_id = p_user_id AND status = 'active' AND role <> 'owner';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only an active member can be given that role';
  END IF;
  RETURN p_role;
END;
$$;

REVOKE ALL ON FUNCTION public.set_circle_member_role(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_circle_member_role(uuid, uuid, text) TO authenticated;

-- A creator can switch off questions, experiences or Moments for members.
CREATE OR REPLACE FUNCTION public.enforce_circle_content_toggle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
  v_enabled boolean;
BEGIN
  IF NEW.circle_id IS NULL OR public.circle_is_privileged(NEW.circle_id) THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'moments' THEN
    v_kind := 'moment';
  ELSE
    v_kind := to_jsonb(NEW) ->> 'type';
  END IF;
  SELECT CASE v_kind
      WHEN 'question' THEN s.questions_enabled
      WHEN 'experience' THEN s.experiences_enabled
      WHEN 'moment' THEN s.moments_enabled
      ELSE true
    END
  INTO v_enabled
  FROM public.circle_settings s
  WHERE s.circle_id = NEW.circle_id;
  IF v_enabled IS FALSE THEN
    RAISE EXCEPTION 'This Circle has turned % off', CASE v_kind WHEN 'moment' THEN 'Moments' ELSE v_kind || 's' END;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_circle_content_toggle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS circle_content_toggle ON public.circle_content;
CREATE TRIGGER circle_content_toggle
  BEFORE INSERT ON public.circle_content
  FOR EACH ROW EXECUTE FUNCTION public.enforce_circle_content_toggle();

DROP TRIGGER IF EXISTS moments_circle_toggle ON public.moments;
CREATE TRIGGER moments_circle_toggle
  BEFORE INSERT OR UPDATE OF circle_id ON public.moments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_circle_content_toggle();

CREATE OR REPLACE FUNCTION public.get_circle_content_settings(p_circle_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'questions', coalesce(s.questions_enabled, true),
    'experiences', coalesce(s.experiences_enabled, true),
    'moments', coalesce(s.moments_enabled, true)
  )
  FROM (SELECT 1) one
  LEFT JOIN public.circle_settings s ON s.circle_id = p_circle_id
  WHERE public.circle_is_active_member(p_circle_id) OR public.circle_is_privileged(p_circle_id);
$$;

REVOKE ALL ON FUNCTION public.get_circle_content_settings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_content_settings(uuid) TO authenticated;

-- Routines a participant follows inside one Circle journey.
CREATE OR REPLACE FUNCTION public.circle_journey_member_routines(p_circle_journey_id uuid)
RETURNS TABLE(user_id uuid, routine_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT p.user_id, r.id
  FROM public.circle_journey_participations p
  JOIN public.routines r ON r.user_id = p.user_id
    AND (r.journey_id = p.journey_id OR EXISTS (
      SELECT 1 FROM public.journey_routines jr
      WHERE jr.journey_id = p.journey_id AND jr.routine_id = r.id AND jr.detached_at IS NULL
    ))
  WHERE p.circle_journey_id = p_circle_journey_id
    AND p.status = 'active'
    AND r.status IN ('active', 'paused', 'completed');
$$;

REVOKE ALL ON FUNCTION public.circle_journey_member_routines(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_circle_journey_detail(p_circle_journey_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_j public.circle_journeys%ROWTYPE;
  v_member boolean;
  v_routines integer;
  v_average integer;
BEGIN
  SELECT * INTO v_j FROM public.circle_journeys WHERE id = p_circle_journey_id;
  IF NOT FOUND OR NOT public.circle_program_readable(v_j.circle_id, v_j.status) THEN
    RAISE EXCEPTION 'Journey not found';
  END IF;
  v_member := public.circle_is_active_member(v_j.circle_id) OR public.circle_is_privileged(v_j.circle_id);

  -- An average over very few people would reveal one person's progress.
  SELECT count(*) INTO v_routines FROM public.circle_journey_member_routines(p_circle_journey_id);
  IF v_routines >= 5 THEN
    SELECT round(avg((public.routine_progress_core(m.routine_id, m.user_id) ->> 'percent')::numeric))
    INTO v_average
    FROM (SELECT * FROM public.circle_journey_member_routines(p_circle_journey_id) LIMIT 200) m;
  END IF;

  RETURN jsonb_build_object(
    'participants', (SELECT count(DISTINCT p.user_id) FROM public.circle_journey_participations p
      WHERE p.circle_journey_id = p_circle_journey_id AND p.status = 'active'),
    'checkedInToday', (SELECT count(DISTINCT m.user_id)
      FROM public.circle_journey_member_routines(p_circle_journey_id) m
      JOIN public.routine_sessions s ON s.routine_id = m.routine_id
      WHERE s.status = 'completed' AND s.completed_at >= date_trunc('day', now())),
    'sessionsCompleted', (SELECT count(*)
      FROM public.circle_journey_member_routines(p_circle_journey_id) m
      JOIN public.routine_sessions s ON s.routine_id = m.routine_id
      WHERE s.status = 'completed'),
    'averagePercent', v_average,
    'people', CASE WHEN v_member THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('userId', x.user_id, 'joinedAt', x.joined_at) ORDER BY x.joined_at)
      FROM (SELECT p.user_id, p.joined_at FROM public.circle_journey_participations p
        WHERE p.circle_journey_id = p_circle_journey_id AND p.status = 'active'
        ORDER BY p.joined_at LIMIT 100) x
    ), '[]'::jsonb) ELSE '[]'::jsonb END,
    'content', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', x.id, 'authorId', x.author_id, 'type', x.type, 'body', x.body, 'createdAt', x.created_at) ORDER BY x.created_at DESC)
      FROM (SELECT c.id, c.author_id, c.type, c.body, c.created_at FROM public.circle_content c
        WHERE c.circle_id = v_j.circle_id
          AND c.status = 'published'
          AND c.type IN ('question', 'experience')
          AND c.journey_id IN (SELECT p.journey_id FROM public.circle_journey_participations p
            WHERE p.circle_journey_id = p_circle_journey_id)
          AND public.circle_can_read_content(c.id)
        ORDER BY c.created_at DESC LIMIT 40) x
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_circle_journey_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_journey_detail(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_circle_activity_detail(p_activity_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_a public.circle_activities%ROWTYPE;
  v_member boolean;
BEGIN
  SELECT * INTO v_a FROM public.circle_activities WHERE id = p_activity_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;
  v_member := public.circle_is_active_member(v_a.circle_id);
  IF NOT (
    public.circle_is_privileged(v_a.circle_id)
    OR (v_member AND v_a.status <> 'draft')
  ) THEN
    RAISE EXCEPTION 'Activity not found';
  END IF;

  RETURN jsonb_build_object(
    'participants', (SELECT count(*) FROM public.circle_activity_members m WHERE m.activity_id = p_activity_id AND m.status <> 'left'),
    'completed', (SELECT count(*) FROM public.circle_activity_members m WHERE m.activity_id = p_activity_id AND m.status = 'completed'),
    'checkins', (SELECT count(*) FROM public.circle_checkins c WHERE c.activity_id = p_activity_id),
    'checkedInToday', (SELECT count(DISTINCT c.user_id) FROM public.circle_checkins c WHERE c.activity_id = p_activity_id AND c.checkin_date = current_date),
    'joined', EXISTS (SELECT 1 FROM public.circle_activity_members m WHERE m.activity_id = p_activity_id AND m.user_id = auth.uid() AND m.status <> 'left'),
    'people', coalesce((
      SELECT jsonb_agg(jsonb_build_object('userId', x.user_id, 'joinedAt', x.joined_at, 'checkins', x.n) ORDER BY x.joined_at)
      FROM (SELECT m.user_id, m.joined_at,
          (SELECT count(*) FROM public.circle_checkins c WHERE c.activity_id = p_activity_id AND c.user_id = m.user_id) AS n
        FROM public.circle_activity_members m
        WHERE m.activity_id = p_activity_id AND m.status <> 'left'
        ORDER BY m.joined_at LIMIT 100) x
    ), '[]'::jsonb),
    'updates', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', x.id, 'userId', x.user_id, 'date', x.checkin_date, 'note', x.note) ORDER BY x.created_at DESC)
      FROM (SELECT c.id, c.user_id, c.checkin_date, c.note, c.created_at FROM public.circle_checkins c
        WHERE c.activity_id = p_activity_id AND coalesce(c.note, '') <> ''
        ORDER BY c.created_at DESC LIMIT 40) x
    ), '[]'::jsonb),
    'content', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', x.id, 'authorId', x.author_id, 'type', x.type, 'body', x.body, 'createdAt', x.created_at) ORDER BY x.created_at DESC)
      FROM (SELECT c.id, c.author_id, c.type, c.body, c.created_at FROM public.circle_content c
        WHERE c.activity_id = p_activity_id
          AND c.status = 'published'
          AND c.type IN ('question', 'experience')
          AND public.circle_can_read_content(c.id)
        ORDER BY c.created_at DESC LIMIT 40) x
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_circle_activity_detail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_activity_detail(uuid) TO authenticated;

-- Participation figures for the management activity list.
CREATE OR REPLACE FUNCTION public.get_circle_program_summaries(p_circle_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  RETURN jsonb_build_object(
    'journeys', coalesce((
      SELECT jsonb_object_agg(j.id, jsonb_build_object(
        'participants', (SELECT count(DISTINCT p.user_id) FROM public.circle_journey_participations p
          WHERE p.circle_journey_id = j.id AND p.status = 'active'),
        'checkedInToday', (SELECT count(DISTINCT m.user_id) FROM public.circle_journey_member_routines(j.id) m
          JOIN public.routine_sessions s ON s.routine_id = m.routine_id
          WHERE s.status = 'completed' AND s.completed_at >= date_trunc('day', now()))
      )) FROM public.circle_journeys j WHERE j.circle_id = p_circle_id
    ), '{}'::jsonb),
    'routines', coalesce((
      SELECT jsonb_object_agg(r.id, jsonb_build_object(
        'participants', (SELECT count(DISTINCT x.user_id) FROM public.routines x
          WHERE x.source_circle_routine_id = r.id AND x.status IN ('active', 'paused', 'completed')),
        'checkedInToday', (SELECT count(DISTINCT x.user_id) FROM public.routines x
          JOIN public.routine_sessions s ON s.routine_id = x.id
          WHERE x.source_circle_routine_id = r.id AND s.status = 'completed' AND s.completed_at >= date_trunc('day', now()))
      )) FROM public.circle_routines r WHERE r.circle_id = p_circle_id
    ), '{}'::jsonb),
    'activities', coalesce((
      SELECT jsonb_object_agg(a.id, jsonb_build_object(
        'participants', (SELECT count(*) FROM public.circle_activity_members m WHERE m.activity_id = a.id AND m.status <> 'left'),
        'checkedInToday', (SELECT count(DISTINCT c.user_id) FROM public.circle_checkins c WHERE c.activity_id = a.id AND c.checkin_date = current_date)
      )) FROM public.circle_activities a WHERE a.circle_id = p_circle_id
    ), '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_circle_program_summaries(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_program_summaries(uuid) TO authenticated;

-- Visitors of a public Circle can see the cover art of its published programs.
-- A file that belongs to a Moment always follows the Moment's own visibility.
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

  IF EXISTS (SELECT 1 FROM public.moment_media mm WHERE mm.storage_path = p_name) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.circles c
    WHERE c.id = v_circle AND c.status = 'active' AND c.visibility = 'public'
      AND (
        p_name IN (c.background_video_path, c.background_image_path, c.cover_path, c.avatar_path)
        OR EXISTS (SELECT 1 FROM public.circle_journeys j
          WHERE j.circle_id = c.id AND j.cover_path = p_name AND j.status IN ('scheduled', 'active', 'paused', 'ended'))
        OR EXISTS (SELECT 1 FROM public.circle_routines r
          WHERE r.circle_id = c.id AND r.cover_path = p_name AND r.status IN ('scheduled', 'active', 'paused', 'ended'))
      )
  ) THEN
    RETURN true;
  END IF;

  RETURN public.circle_is_active_member(v_circle);
END;
$$;
