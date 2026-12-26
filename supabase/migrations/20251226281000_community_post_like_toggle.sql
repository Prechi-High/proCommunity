-- Let a member undo a post like, and tell the author about a new like.

CREATE OR REPLACE FUNCTION public.react_community_post(p_post_id uuid, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
  removed integer := 0;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_kind NOT IN ('like', 'share') THEN
    RAISE EXCEPTION 'Invalid reaction';
  END IF;
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR post.status <> 'published' THEN
    RAISE EXCEPTION 'Post not found';
  END IF;

  IF p_kind = 'like' AND EXISTS (
    SELECT 1 FROM public.community_post_reactions
    WHERE post_id = p_post_id AND user_id = uid AND kind = 'like'
  ) THEN
    DELETE FROM public.community_post_reactions
    WHERE post_id = p_post_id AND user_id = uid AND kind = 'like';
    removed := 1;
  ELSE
    INSERT INTO public.community_post_reactions (post_id, user_id, kind)
    VALUES (p_post_id, uid, p_kind)
    ON CONFLICT (post_id, user_id, kind) DO NOTHING;
  END IF;

  UPDATE public.community_posts
    SET like_count = (SELECT count(*) FROM public.community_post_reactions r WHERE r.post_id = p_post_id AND r.kind = 'like'),
        share_count = (SELECT count(*) FROM public.community_post_reactions r WHERE r.post_id = p_post_id AND r.kind = 'share'),
        updated_at = now()
    WHERE id = p_post_id;

  PERFORM public.community_emit_event('experience_reacted', p_post_id, jsonb_build_object('kind', p_kind, 'removed', removed = 1));

  IF p_kind = 'like' AND removed = 0 THEN
    PERFORM public.community_notify(
      post.author_id,
      'post_like',
      'New like',
      'Someone liked your post.',
      jsonb_build_object('post_id', p_post_id, 'actor_id', uid),
      'post_like:' || p_post_id::text || ':' || uid::text
    );
  END IF;

  RETURN public.community_project_post(p_post_id, true);
END;
$$;
