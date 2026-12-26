-- One points row per completed routine session. Members can read only their own rows.

CREATE TABLE IF NOT EXISTS public.routine_checkin_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  routine_id uuid NOT NULL REFERENCES public.routines (id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.routine_sessions (id) ON DELETE CASCADE,
  points integer NOT NULL CHECK (points >= 0),
  products_used integer NOT NULL DEFAULT 0 CHECK (products_used >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, session_id)
);

CREATE INDEX IF NOT EXISTS routine_checkin_points_user_idx
  ON public.routine_checkin_points (user_id, created_at DESC);

ALTER TABLE public.routine_checkin_points ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS routine_checkin_points_own ON public.routine_checkin_points;
CREATE POLICY routine_checkin_points_own ON public.routine_checkin_points
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.award_routine_checkin_points(p_session_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_routine uuid;
  v_owner uuid;
  v_used integer;
  v_points integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;

  SELECT s.routine_id, r.user_id
    INTO v_routine, v_owner
  FROM public.routine_sessions s
  JOIN public.routines r ON r.id = s.routine_id
  WHERE s.id = p_session_id;

  IF v_routine IS NULL OR v_owner IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'That check-in is not yours';
  END IF;

  SELECT count(*)::int INTO v_used
  FROM public.routine_session_items
  WHERE session_id = p_session_id AND state = 'completed';

  -- 10 points for each product used, plus 5 for finishing the session.
  v_points := (v_used * 10) + 5;

  INSERT INTO public.routine_checkin_points (user_id, routine_id, session_id, points, products_used)
  VALUES (v_uid, v_routine, p_session_id, v_points, v_used)
  ON CONFLICT (user_id, session_id) DO UPDATE
    SET points = EXCLUDED.points,
        products_used = EXCLUDED.products_used;

  RETURN v_points;
END;
$$;

REVOKE ALL ON FUNCTION public.award_routine_checkin_points(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_routine_checkin_points(uuid) TO authenticated;
GRANT SELECT ON public.routine_checkin_points TO authenticated;
