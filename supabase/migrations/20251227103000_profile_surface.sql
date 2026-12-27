-- Profile surface: aggregates and privacy-filtered post lists (read-only; no save-path changes).

ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;

ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS profile_pinned_at timestamptz;

ALTER TABLE public.community_post_answers
  ADD COLUMN IF NOT EXISTS helpful_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.fetch_unmask_profile_surface(p_author_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  viewer uuid := auth.uid();
  is_owner boolean := viewer IS NOT NULL AND viewer = p_author_id;
  prof record;
  follower_total integer := 0;
  following_total integer := 0;
  followers_gained_7d integer := 0;
  helpful_total integer := 0;
  draft_count integer := 0;
  posts jsonb := '[]'::jsonb;
  routines jsonb := '[]'::jsonb;
  saved jsonb := '[]'::jsonb;
BEGIN
  IF p_author_id IS NULL THEN
    RETURN jsonb_build_object('available', false);
  END IF;

  SELECT p.user_id, p.display_name, p.handle, p.avatar_url
  INTO prof
  FROM public.unmask_public_profiles p
  WHERE p.user_id = p_author_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('available', false);
  END IF;

  SELECT count(*)::integer INTO follower_total
  FROM public.profile_follows WHERE followee_id = p_author_id;
  SELECT count(*)::integer INTO following_total
  FROM public.profile_follows WHERE follower_id = p_author_id;
  SELECT count(*)::integer INTO followers_gained_7d
  FROM public.profile_follows
  WHERE followee_id = p_author_id AND created_at > (now() - interval '7 days');

  SELECT COALESCE(sum(a.helpful_count), 0)::integer INTO helpful_total
  FROM public.community_post_answers a
  WHERE a.author_id = p_author_id;

  IF is_owner THEN
    SELECT count(*)::integer INTO draft_count
    FROM public.community_posts cp
    WHERE cp.author_id = p_author_id AND cp.status IN ('draft', 'hidden');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      public.community_project_post(cp.id, false)
        || jsonb_build_object(
          'viewCount', cp.view_count,
          'profilePinnedAt', cp.profile_pinned_at
        )
      ORDER BY cp.profile_pinned_at DESC NULLS LAST, cp.published_at DESC NULLS LAST, cp.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO posts
  FROM public.community_posts cp
  WHERE cp.author_id = p_author_id
    AND public.community_can_read_post(cp);

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'visibility', r.visibility
    ) ORDER BY r.updated_at DESC), '[]'::jsonb)
  INTO routines
  FROM public.routines r
  WHERE r.user_id = p_author_id
    AND public.community_routine_visible(r.id, viewer);

  IF is_owner THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'momentId', mr.moment_id,
        'savedAt', mr.created_at
      ) ORDER BY mr.created_at DESC), '[]'::jsonb)
    INTO saved
    FROM public.moment_reactions mr
    WHERE mr.user_id = p_author_id AND mr.kind = 'save';
  END IF;

  RETURN jsonb_build_object(
    'available', true,
    'isOwner', is_owner,
    'profile', jsonb_build_object(
      'id', prof.user_id,
      'displayName', prof.display_name,
      'handle', prof.handle,
      'avatarUrl', prof.avatar_url
    ),
    'stats', jsonb_build_object(
      'following', following_total,
      'followers', follower_total,
      'followersGained7d', followers_gained_7d,
      'helpful', helpful_total
    ),
    'draftCount', draft_count,
    'posts', posts,
    'routines', routines,
    'saved', saved
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_unmask_profile_surface(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_unmask_profile_surface(uuid) TO anon, authenticated;