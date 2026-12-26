-- Circle system integrity: membership repair, counters, visibility, program reads.
-- Existing QA private circle is missing its owner membership and settings row.
-- Relationship columns currently have no orphans, so foreign keys can be added.

-- ---------------------------------------------------------------------------
-- Repair circles that were created outside create_circle
-- ---------------------------------------------------------------------------
INSERT INTO public.circle_settings (circle_id)
SELECT c.id
FROM public.circles c
WHERE NOT EXISTS (
  SELECT 1 FROM public.circle_settings s WHERE s.circle_id = c.id
);

INSERT INTO public.circle_members (circle_id, user_id, role, status, joined_at, approved_at)
SELECT c.id, c.owner_id, 'owner', 'active', coalesce(c.created_at, now()), now()
FROM public.circles c
WHERE NOT EXISTS (
  SELECT 1
  FROM public.circle_members m
  WHERE m.circle_id = c.id AND m.user_id = c.owner_id
);

UPDATE public.circles c
SET member_count = (
  SELECT count(*)::integer
  FROM public.circle_members m
  WHERE m.circle_id = c.id AND m.status = 'active'
),
updated_at = now();

-- ---------------------------------------------------------------------------
-- Member count is maintained by the database, not the client
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recount_circle_members()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_circle uuid;
BEGIN
  v_circle := coalesce(NEW.circle_id, OLD.circle_id);
  UPDATE public.circles
  SET member_count = (
    SELECT count(*)::integer
    FROM public.circle_members
    WHERE circle_id = v_circle AND status = 'active'
  ),
  updated_at = now()
  WHERE id = v_circle;
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS circle_members_recount ON public.circle_members;
CREATE TRIGGER circle_members_recount
AFTER INSERT OR UPDATE OF status OR DELETE ON public.circle_members
FOR EACH ROW
EXECUTE FUNCTION public.recount_circle_members();

CREATE OR REPLACE FUNCTION public.leave_circle(p_circle_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO v_role
  FROM public.circle_members
  WHERE circle_id = p_circle_id AND user_id = v_uid;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Not a member';
  END IF;
  IF v_role = 'owner' THEN
    RAISE EXCEPTION 'The circle owner cannot leave';
  END IF;

  UPDATE public.circle_members
  SET status = 'left', left_at = now(), updated_at = now()
  WHERE circle_id = p_circle_id AND user_id = v_uid AND status IN ('active', 'pending');

  RETURN 'left';
END;
$$;

REVOKE ALL ON FUNCTION public.leave_circle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.leave_circle(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_circle_member_status(
  p_circle_id uuid,
  p_user_id uuid,
  p_status text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_target_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_status NOT IN ('removed', 'blocked', 'active') THEN
    RAISE EXCEPTION 'Unsupported status';
  END IF;

  SELECT role INTO v_target_role
  FROM public.circle_members
  WHERE circle_id = p_circle_id AND user_id = p_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Member not found';
  END IF;
  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'The owner cannot be removed';
  END IF;

  UPDATE public.circle_members
  SET status = p_status,
      left_at = CASE WHEN p_status IN ('removed', 'blocked') THEN now() ELSE left_at END,
      updated_at = now()
  WHERE circle_id = p_circle_id AND user_id = p_user_id;

  RETURN p_status;
END;
$$;

REVOKE ALL ON FUNCTION public.set_circle_member_status(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_circle_member_status(uuid, uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- Foreign keys. Orphan counts were zero before this migration.
-- ---------------------------------------------------------------------------
ALTER TABLE public.journeys
  DROP CONSTRAINT IF EXISTS journeys_circle_id_fkey;
ALTER TABLE public.journeys
  ADD CONSTRAINT journeys_circle_id_fkey
  FOREIGN KEY (circle_id) REFERENCES public.circles (id) ON DELETE SET NULL;

ALTER TABLE public.journeys
  DROP CONSTRAINT IF EXISTS journeys_circle_journey_id_fkey;
ALTER TABLE public.journeys
  ADD CONSTRAINT journeys_circle_journey_id_fkey
  FOREIGN KEY (circle_journey_id) REFERENCES public.circle_journeys (id) ON DELETE SET NULL;

ALTER TABLE public.circle_routine_goals
  DROP CONSTRAINT IF EXISTS circle_routine_goals_circle_id_fkey;
ALTER TABLE public.circle_routine_goals
  ADD CONSTRAINT circle_routine_goals_circle_id_fkey
  FOREIGN KEY (circle_id) REFERENCES public.circles (id) ON DELETE CASCADE;

ALTER TABLE public.routines
  DROP CONSTRAINT IF EXISTS routines_circle_goal_id_fkey;
ALTER TABLE public.routines
  ADD CONSTRAINT routines_circle_goal_id_fkey
  FOREIGN KEY (circle_goal_id) REFERENCES public.circle_routine_goals (id) ON DELETE SET NULL;

ALTER TABLE public.circle_journeys
  VALIDATE CONSTRAINT circle_journeys_circle_fk;
ALTER TABLE public.circle_routines
  VALIDATE CONSTRAINT circle_routines_circle_fk;

-- ---------------------------------------------------------------------------
-- Circle visibility for a routine is membership in a circle that actually
-- references the routine. circle_goal_id is a goal id, not a circle id.
-- ---------------------------------------------------------------------------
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
  IF rec.user_id = p_viewer THEN
    RETURN true;
  END IF;
  IF rec.visibility = 'private' THEN
    RETURN false;
  END IF;
  IF rec.visibility = 'public' THEN
    RETURN true;
  END IF;
  IF rec.visibility = 'circle' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.circle_activities a
      JOIN public.circle_members cm ON cm.circle_id = a.circle_id
      WHERE a.routine_id = rec.id
        AND cm.user_id = p_viewer
        AND cm.status = 'active'
    ) OR EXISTS (
      SELECT 1
      FROM public.circle_routine_participations p
      JOIN public.circle_routine_goals g ON g.id = p.circle_goal_id
      JOIN public.circle_members cm ON cm.circle_id = g.circle_id
      WHERE p.routine_id = rec.id
        AND cm.user_id = p_viewer
        AND cm.status = 'active'
    ) OR EXISTS (
      SELECT 1
      FROM public.circle_routines cr
      JOIN public.circle_members cm ON cm.circle_id = cr.circle_id
      WHERE cr.legacy_shared_routine_id = rec.id
        AND cr.status = 'active'
        AND cm.user_id = p_viewer
        AND cm.status = 'active'
    );
  END IF;
  RETURN false;
END;
$$;

-- ---------------------------------------------------------------------------
-- Program status can be draft or scheduled. Members only see published states.
-- ---------------------------------------------------------------------------
ALTER TABLE public.circle_journeys DROP CONSTRAINT IF EXISTS circle_journeys_status_check;
ALTER TABLE public.circle_journeys
  ADD CONSTRAINT circle_journeys_status_check
  CHECK (status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'active'::text, 'paused'::text, 'ended'::text, 'archived'::text]));

ALTER TABLE public.circle_routines DROP CONSTRAINT IF EXISTS circle_routines_status_check;
ALTER TABLE public.circle_routines
  ADD CONSTRAINT circle_routines_status_check
  CHECK (status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'active'::text, 'paused'::text, 'ended'::text, 'archived'::text]));

ALTER TABLE public.circle_journeys
  ADD COLUMN IF NOT EXISTS cover_path text,
  ADD COLUMN IF NOT EXISTS start_at timestamptz,
  ADD COLUMN IF NOT EXISTS end_at timestamptz,
  ADD COLUMN IF NOT EXISTS goal text;

ALTER TABLE public.circle_routines
  ADD COLUMN IF NOT EXISTS cover_path text,
  ADD COLUMN IF NOT EXISTS duration_days integer,
  ADD COLUMN IF NOT EXISTS participation_mode text NOT NULL DEFAULT 'open';

ALTER TABLE public.circle_routines DROP CONSTRAINT IF EXISTS circle_routines_participation_mode_check;
ALTER TABLE public.circle_routines
  ADD CONSTRAINT circle_routines_participation_mode_check
  CHECK (participation_mode = ANY (ARRAY['required'::text, 'recommended'::text, 'open'::text]));

CREATE TABLE IF NOT EXISTS public.circle_journey_routines (
  circle_journey_id uuid NOT NULL REFERENCES public.circle_journeys (id) ON DELETE CASCADE,
  circle_routine_id uuid NOT NULL REFERENCES public.circle_routines (id) ON DELETE CASCADE,
  skin_type text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (circle_journey_id, circle_routine_id)
);

CREATE INDEX IF NOT EXISTS circle_journey_routines_routine_idx
  ON public.circle_journey_routines (circle_routine_id);

ALTER TABLE public.circle_journey_routines ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.circle_program_readable(p_circle_id uuid, p_status text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.circle_is_privileged(p_circle_id)
    OR (
      p_status = ANY (ARRAY['scheduled'::text, 'active'::text, 'paused'::text, 'ended'::text])
      AND (
        public.circle_is_active_member(p_circle_id)
        OR EXISTS (
          SELECT 1 FROM public.circles c
          WHERE c.id = p_circle_id
            AND c.status = 'active'
            AND c.visibility = 'public'
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.circle_program_readable(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_program_readable(uuid, text) TO anon, authenticated;

DROP POLICY IF EXISTS circle_journeys_creator ON public.circle_journeys;
CREATE POLICY circle_journeys_read ON public.circle_journeys
  FOR SELECT TO authenticated
  USING (public.circle_program_readable(circle_id, status));
CREATE POLICY circle_journeys_creator_write ON public.circle_journeys
  FOR ALL TO authenticated
  USING (creator_user_id = auth.uid() OR public.circle_is_privileged(circle_id))
  WITH CHECK (creator_user_id = auth.uid() OR public.circle_is_privileged(circle_id));

-- Public visitors who are not signed in can read published programs on public circles.
CREATE POLICY circle_journeys_anon_read ON public.circle_journeys
  FOR SELECT TO anon
  USING (
    status = ANY (ARRAY['scheduled'::text, 'active'::text, 'paused'::text, 'ended'::text])
    AND EXISTS (
      SELECT 1 FROM public.circles c
      WHERE c.id = circle_id AND c.status = 'active' AND c.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS circle_routines_creator ON public.circle_routines;
CREATE POLICY circle_routines_read ON public.circle_routines
  FOR SELECT TO authenticated
  USING (public.circle_program_readable(circle_id, status));
CREATE POLICY circle_routines_creator_write ON public.circle_routines
  FOR ALL TO authenticated
  USING (creator_user_id = auth.uid() OR public.circle_is_privileged(circle_id))
  WITH CHECK (creator_user_id = auth.uid() OR public.circle_is_privileged(circle_id));
CREATE POLICY circle_routines_anon_read ON public.circle_routines
  FOR SELECT TO anon
  USING (
    status = ANY (ARRAY['scheduled'::text, 'active'::text, 'paused'::text, 'ended'::text])
    AND EXISTS (
      SELECT 1 FROM public.circles c
      WHERE c.id = circle_id AND c.status = 'active' AND c.visibility = 'public'
    )
  );

CREATE POLICY circle_journey_routines_read ON public.circle_journey_routines
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id
        AND public.circle_program_readable(j.circle_id, j.status)
    )
  );
CREATE POLICY circle_journey_routines_write ON public.circle_journey_routines
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id
        AND (j.creator_user_id = auth.uid() OR public.circle_is_privileged(j.circle_id))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.circle_journeys j
      WHERE j.id = circle_journey_id
        AND (j.creator_user_id = auth.uid() OR public.circle_is_privileged(j.circle_id))
    )
  );

CREATE INDEX IF NOT EXISTS circle_journeys_circle_status_idx
  ON public.circle_journeys (circle_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS circle_routines_circle_status_idx
  ON public.circle_routines (circle_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS circle_content_circle_created_idx
  ON public.circle_content (circle_id, created_at DESC);
CREATE INDEX IF NOT EXISTS circle_activities_circle_created_idx
  ON public.circle_activities (circle_id, created_at DESC);
