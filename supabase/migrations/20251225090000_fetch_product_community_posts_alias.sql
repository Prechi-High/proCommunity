-- fetch_product_community_posts selected t.routine_tag.target_id from a subquery
-- aliased as routine_tag. Postgres rejects that reference, so the product page
-- received an error and showed no questions even when a published post tagged the product.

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
BEGIN
  SELECT coalesce(jsonb_agg(public.community_project_post(p.id, false) ORDER BY p.published_at DESC), '[]'::jsonb)
    INTO posts
  FROM (
    SELECT DISTINCT cp.id, cp.published_at
    FROM public.community_posts AS cp
    JOIN public.community_post_tags AS t ON t.post_id = cp.id
    WHERE cp.status = 'published'
      AND t.tag_type = 'product'
      AND t.target_id = p_product_id
    ORDER BY cp.published_at DESC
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

REVOKE ALL ON FUNCTION public.fetch_product_community_posts(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_product_community_posts(text) TO anon, authenticated;
