CREATE TABLE IF NOT EXISTS public.community_post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, sort_order)
);

CREATE INDEX IF NOT EXISTS community_post_media_post_idx
  ON public.community_post_media (post_id, sort_order);

ALTER TABLE public.community_post_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS community_post_media_read ON public.community_post_media;
CREATE POLICY community_post_media_read ON public.community_post_media
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts AS post
      WHERE post.id = community_post_media.post_id
        AND public.community_can_read_post(post)
    )
  );

DROP POLICY IF EXISTS community_post_media_author_insert ON public.community_post_media;
CREATE POLICY community_post_media_author_insert ON public.community_post_media
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.community_posts AS post
      WHERE post.id = community_post_media.post_id
        AND post.author_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS community_post_media_author_update ON public.community_post_media;
CREATE POLICY community_post_media_author_update ON public.community_post_media
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.community_posts AS post
      WHERE post.id = community_post_media.post_id AND post.author_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.community_posts AS post
      WHERE post.id = community_post_media.post_id AND post.author_id = auth.uid()
    )
  );

GRANT SELECT ON public.community_post_media TO anon, authenticated;
GRANT INSERT ON public.community_post_media TO authenticated;
GRANT UPDATE ON public.community_post_media TO authenticated;

CREATE OR REPLACE FUNCTION public.circle_media_readable(p_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_segment text := split_part(p_name, '/', 2);
  v_circle uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.moment_media AS media
    JOIN public.moments AS moment ON moment.id = media.moment_id
    WHERE media.storage_path = p_name AND public.moment_readable(moment)
  ) THEN RETURN true; END IF;

  IF EXISTS (
    SELECT 1 FROM public.community_post_media AS media
    JOIN public.community_posts AS post ON post.id = media.post_id
    WHERE media.storage_path = p_name AND public.community_can_read_post(post)
  ) THEN RETURN true; END IF;

  IF v_segment !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  v_circle := v_segment::uuid;
  IF EXISTS (
    SELECT 1 FROM public.circles AS circle
    WHERE circle.id = v_circle AND circle.status = 'active' AND circle.visibility = 'public'
      AND p_name IN (circle.background_video_path, circle.background_image_path, circle.cover_path, circle.avatar_path)
  ) THEN RETURN true; END IF;
  IF NOT public.circle_is_active_member(v_circle) THEN RETURN false; END IF;
  RETURN NOT EXISTS (
    SELECT 1 FROM public.moment_media AS media
    JOIN public.moments AS moment ON moment.id = media.moment_id
    WHERE media.storage_path = p_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.circle_media_readable(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_media_readable(text) TO anon, authenticated;
