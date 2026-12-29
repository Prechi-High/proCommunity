ALTER TABLE public.moments
  DROP CONSTRAINT IF EXISTS moments_visibility_check;

ALTER TABLE public.moments
  ADD CONSTRAINT moments_visibility_check
  CHECK (visibility IN ('public', 'followers', 'circle', 'private'));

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
  IF p_moment.visibility = 'followers' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.profile_follows AS follow
      WHERE follow.followee_id = p_moment.author_id
        AND follow.follower_id = auth.uid()
    );
  END IF;
  IF p_moment.visibility = 'public' THEN
    IF p_moment.circle_id IS NULL THEN RETURN true; END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.circles AS circle
      WHERE circle.id = p_moment.circle_id
        AND circle.status = 'active'
        AND circle.visibility = 'public'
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
