-- Shared skin type stays visible to signed-in readers and hidden from logged-out viewers.

CREATE OR REPLACE FUNCTION public.community_project_post(p_post_id uuid, p_include_answers boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post public.community_posts%ROWTYPE;
  author_name text;
  author_handle text;
  author_avatar text;
  tags jsonb := '[]'::jsonb;
  answers jsonb := '[]'::jsonb;
  skin text := NULL;
  tag_row public.community_post_tags%ROWTYPE;
  resolved jsonb;
BEGIN
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR NOT public.community_can_read_post(post) THEN
    RETURN NULL;
  END IF;

  SELECT p.display_name, p.handle, p.avatar_url
    INTO author_name, author_handle, author_avatar
  FROM public.unmask_public_profiles p
  WHERE p.user_id = post.author_id;

  IF post.share_skin_type AND auth.uid() IS NOT NULL THEN
    SELECT s.skin_type INTO skin FROM public.community_post_skin_snapshots s WHERE s.post_id = post.id;
  END IF;

  FOR tag_row IN
    SELECT * FROM public.community_post_tags t WHERE t.post_id = post.id ORDER BY t.position, t.created_at
  LOOP
    resolved := coalesce(public.resolve_community_tag(tag_row.tag_type, tag_row.target_id),
      jsonb_build_object('type', tag_row.tag_type, 'targetId', tag_row.target_id, 'available', false, 'label', 'Unavailable'));
    IF tag_row.usage_duration IS NOT NULL THEN
      resolved := resolved || jsonb_build_object('usageDuration', tag_row.usage_duration);
    END IF;
    tags := tags || jsonb_build_array(resolved);
  END LOOP;

  IF skin IS NOT NULL THEN
    tags := tags || jsonb_build_array(jsonb_build_object(
      'type', 'skin_type', 'targetId', skin, 'available', true, 'label', '@skintype', 'name', skin, 'subtitle', skin
    ));
  END IF;

  IF p_include_answers THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'postId', a.post_id,
      'authorId', a.author_id,
      'authorName', coalesce(pp.display_name, 'Member'),
      'authorAvatar', pp.avatar_url,
      'body', a.body,
      'isAuthor', a.author_id = post.author_id,
      'usageDuration', a.usage_duration,
      'createdAt', a.created_at
    ) ORDER BY a.created_at), '[]'::jsonb)
    INTO answers
    FROM public.community_post_answers a
    LEFT JOIN public.unmask_public_profiles pp ON pp.user_id = a.author_id
    WHERE a.post_id = post.id;
  END IF;

  RETURN jsonb_build_object(
    'id', post.id,
    'type', post.type,
    'authorId', post.author_id,
    'authorName', coalesce(author_name, 'Member'),
    'authorHandle', author_handle,
    'authorAvatar', author_avatar,
    'body', post.body,
    'status', post.status,
    'shareSkinType', CASE WHEN auth.uid() IS NULL THEN false ELSE post.share_skin_type END,
    'skinTypeSnapshot', skin,
    'tags', tags,
    'answers', answers,
    'answerCount', post.answer_count,
    'likeCount', post.like_count,
    'shareCount', post.share_count,
    'createdAt', post.created_at,
    'updatedAt', post.updated_at,
    'publishedAt', post.published_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.community_project_post(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_project_post(uuid, boolean) TO anon, authenticated;
