-- Private circles are unreadable to non-members under RLS, which left no way to
-- request access from a shared link. This exposes identity fields only, to
-- signed-in users who already know the circle id and are not blocked.
CREATE OR REPLACE FUNCTION public.get_circle_preview(p_circle_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', c.id,
    'owner_id', c.owner_id,
    'name', c.name,
    'description', c.description,
    'category', c.category,
    'topic', c.topic,
    'visibility', c.visibility,
    'member_count', c.member_count,
    'cover_path', c.cover_path,
    'status', c.status,
    'membership', m.status
  )
  FROM public.circles c
  LEFT JOIN public.circle_members m ON m.circle_id = c.id AND m.user_id = auth.uid()
  WHERE c.id = p_circle_id
    AND c.status = 'active'
    AND auth.uid() IS NOT NULL
    AND m.status IS DISTINCT FROM 'blocked';
$$;

REVOKE ALL ON FUNCTION public.get_circle_preview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_preview(uuid) TO authenticated;
