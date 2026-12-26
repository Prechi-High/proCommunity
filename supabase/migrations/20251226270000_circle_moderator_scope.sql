-- Moderators help with members, content and programs. The Circle's identity and
-- settings, and the standing of other moderators, stay with the owner.

DROP POLICY IF EXISTS circles_owner_update ON public.circles;
CREATE POLICY circles_owner_update ON public.circles
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS circle_settings_privileged_write ON public.circle_settings;
DROP POLICY IF EXISTS circle_settings_owner_write ON public.circle_settings;
CREATE POLICY circle_settings_owner_write ON public.circle_settings
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.circles c WHERE c.id = circle_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.circles c WHERE c.id = circle_id AND c.owner_id = auth.uid()));

DO $do$
DECLARE
  v_def text := pg_get_functiondef('public.update_circle_identity(uuid,text,text,text,text,text,text,text,boolean)'::regprocedure);
BEGIN
  IF position('Only the owner can change Circle settings' IN v_def) = 0 THEN
    IF position('IF NOT public.circle_is_privileged(p_circle_id) THEN' IN v_def) = 0 THEN
      RAISE EXCEPTION 'update_circle_identity no longer has the expected permission check';
    END IF;
    v_def := replace(v_def,
      'IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION ''Not allowed'';',
      'IF NOT EXISTS (SELECT 1 FROM public.circles c WHERE c.id = p_circle_id AND c.owner_id = auth.uid()) THEN
    RAISE EXCEPTION ''Only the owner can change Circle settings'';');
    IF position('Only the owner can change Circle settings' IN v_def) = 0 THEN
      RAISE EXCEPTION 'update_circle_identity permission check was not replaced';
    END IF;
    EXECUTE v_def;
  END IF;
END
$do$;

CREATE OR REPLACE FUNCTION public.set_circle_member_status(p_circle_id uuid, p_user_id uuid, p_status text)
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
  IF v_target_role = 'moderator'
    AND NOT EXISTS (SELECT 1 FROM public.circles c WHERE c.id = p_circle_id AND c.owner_id = v_uid) THEN
    RAISE EXCEPTION 'Only the owner can change a moderator';
  END IF;

  UPDATE public.circle_members
  SET status = p_status,
      left_at = CASE WHEN p_status IN ('removed', 'blocked') THEN now() ELSE left_at END,
      updated_at = now()
  WHERE circle_id = p_circle_id AND user_id = p_user_id;

  RETURN p_status;
END;
$$;
