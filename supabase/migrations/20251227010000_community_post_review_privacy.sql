-- Keep unpublished posts unreadable to logged-out callers, show an author's
-- under_review posts on their own Home and product lists, and reject answers
-- on experience posts.

CREATE OR REPLACE FUNCTION public.community_can_read_post(p_post public.community_posts)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT coalesce(
    p_post.status = 'published'
    OR p_post.author_id = auth.uid()
    OR public.community_is_admin(),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.fetch_community_feed(p_page integer, p_page_size integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  page integer := GREATEST(coalesce(p_page, 1), 1);
  page_size integer := LEAST(GREATEST(coalesce(p_page_size, 10), 1), 50);
  items jsonb;
  total integer;
  viewer uuid := auth.uid();
  viewer_admin boolean := public.community_is_admin();
BEGIN
  SELECT count(*) INTO total
  FROM public.community_posts
  WHERE status = 'published'
     OR (status = 'under_review' AND (author_id = viewer OR viewer_admin));

  SELECT coalesce(jsonb_agg(public.community_project_post(p.id, false) ORDER BY coalesce(p.published_at, p.created_at) DESC), '[]'::jsonb)
    INTO items
  FROM (
    SELECT id, published_at, created_at
    FROM public.community_posts
    WHERE status = 'published'
       OR (status = 'under_review' AND (author_id = viewer OR viewer_admin))
    ORDER BY coalesce(published_at, created_at) DESC NULLS LAST, created_at DESC
    OFFSET (page - 1) * page_size
    LIMIT page_size
  ) p;

  RETURN jsonb_build_object('items', items, 'hasMore', total > page * page_size, 'total', total);
END;
$$;

CREATE OR REPLACE FUNCTION public.fetch_product_community_posts(p_product_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  posts jsonb;
  routines jsonb;
  viewer uuid := auth.uid();
  viewer_admin boolean := public.community_is_admin();
BEGIN
  SELECT coalesce(jsonb_agg(public.community_project_post(p.id, false) ORDER BY coalesce(p.published_at, p.created_at) DESC), '[]'::jsonb)
    INTO posts
  FROM (
    SELECT DISTINCT cp.id, cp.published_at, cp.created_at
    FROM public.community_posts AS cp
    JOIN public.community_post_tags AS t ON t.post_id = cp.id
    WHERE (
        cp.status = 'published'
        OR (cp.status = 'under_review' AND (cp.author_id = viewer OR viewer_admin))
      )
      AND t.tag_type = 'product'
      AND t.target_id = p_product_id
    ORDER BY coalesce(cp.published_at, cp.created_at) DESC
  ) p;

  SELECT coalesce(jsonb_agg(public.resolve_community_tag('routine', r.target_id)), '[]'::jsonb)
    INTO routines
  FROM (
    SELECT DISTINCT routine_tag.target_id
    FROM public.community_posts AS cp
    JOIN public.community_post_tags AS product_tag
      ON product_tag.post_id = cp.id
     AND product_tag.tag_type = 'product'
     AND product_tag.target_id = p_product_id
    JOIN public.community_post_tags AS routine_tag
      ON routine_tag.post_id = cp.id
     AND routine_tag.tag_type = 'routine'
    WHERE cp.status = 'published'
  ) r
  WHERE (public.resolve_community_tag('routine', r.target_id) ->> 'available') = 'true';

  RETURN jsonb_build_object('posts', posts, 'routines', routines);
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_community_post(p_post_id uuid, p_body text, p_usage_duration text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  post public.community_posts%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT * INTO post FROM public.community_posts WHERE id = p_post_id;
  IF NOT FOUND OR post.status <> 'published' THEN
    RAISE EXCEPTION 'Post not found';
  END IF;
  IF post.type = 'experience' THEN
    RAISE EXCEPTION 'Experiences use reactions, not answers';
  END IF;
  IF char_length(btrim(coalesce(p_body, ''))) < 2 THEN
    RAISE EXCEPTION 'Answer is too short';
  END IF;
  INSERT INTO public.community_post_answers (post_id, author_id, body, usage_duration)
  VALUES (p_post_id, uid, btrim(p_body), nullif(btrim(coalesce(p_usage_duration, '')), ''));

  UPDATE public.community_posts
    SET answer_count = (
      SELECT count(*) FROM public.community_post_answers a
      WHERE a.post_id = p_post_id AND a.author_id <> post.author_id
    ),
    updated_at = now()
    WHERE id = p_post_id;

  PERFORM public.community_emit_event('question_answered', p_post_id, jsonb_build_object('authorId', uid));
  PERFORM public.community_notify(
    post.author_id,
    'question_answered',
    'New answer',
    'Someone answered your post.',
    jsonb_build_object('post_id', p_post_id),
    'question_answered:' || p_post_id::text || ':' || uid::text
  );
  RETURN public.community_project_post(p_post_id, true);
END;
$$;

REVOKE ALL ON FUNCTION public.community_can_read_post(public.community_posts) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_can_read_post(public.community_posts) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.fetch_community_feed(integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_community_feed(integer, integer) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.fetch_product_community_posts(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_product_community_posts(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.answer_community_post(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.answer_community_post(uuid, text, text) TO authenticated;
