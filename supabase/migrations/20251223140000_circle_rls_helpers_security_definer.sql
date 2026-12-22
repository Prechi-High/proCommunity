-- Break RLS recursion: circle_members_read calls circle_is_active_member which
-- queries circle_members again. Helpers run as definer and bypass nested RLS.

CREATE OR REPLACE FUNCTION public.circle_is_active_member(p_circle_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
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
SECURITY DEFINER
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
SECURITY DEFINER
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

REVOKE ALL ON FUNCTION public.circle_is_active_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.circle_is_privileged(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.circle_can_read_content(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_is_active_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.circle_is_privileged(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.circle_can_read_content(uuid) TO authenticated;