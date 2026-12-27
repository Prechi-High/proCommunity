-- Public Circles show their published posts to anyone.
-- Previously only visibility = 'circle_plus_unmask' was readable by non-members,
-- but the client defaulted new posts to 'circle_only'.

DROP POLICY IF EXISTS circle_content_read ON public.circle_content;
CREATE POLICY circle_content_read ON public.circle_content
  FOR SELECT TO authenticated
  USING (
    status IN ('published', 'expired')
    AND (
      visibility = 'circle_plus_unmask'
      OR public.circle_is_active_member(circle_id)
      OR EXISTS (
        SELECT 1 FROM public.circles c
        WHERE c.id = circle_id
          AND c.status = 'active'
          AND c.visibility = 'public'
      )
    )
  );

DROP POLICY IF EXISTS circle_content_media_read ON public.circle_content_media;
CREATE POLICY circle_content_media_read ON public.circle_content_media
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_content cc
      WHERE cc.id = circle_content_media.content_id
        AND cc.status IN ('published', 'expired')
        AND (
          cc.visibility = 'circle_plus_unmask'
          OR public.circle_is_active_member(cc.circle_id)
          OR EXISTS (
            SELECT 1 FROM public.circles c
            WHERE c.id = cc.circle_id
              AND c.status = 'active'
              AND c.visibility = 'public'
          )
        )
    )
  );

-- Also allow anonymous reads of published content from public Circles
-- so the Discover rail and logged-out previews work.
DROP POLICY IF EXISTS circle_content_anon_read ON public.circle_content;
CREATE POLICY circle_content_anon_read ON public.circle_content
  FOR SELECT TO anon
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.circles c
      WHERE c.id = circle_id
        AND c.status = 'active'
        AND c.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS circle_content_media_anon_read ON public.circle_content_media;
CREATE POLICY circle_content_media_anon_read ON public.circle_content_media
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.circle_content cc
      JOIN public.circles c ON c.id = cc.circle_id
      WHERE cc.id = circle_content_media.content_id
        AND cc.status = 'published'
        AND c.status = 'active'
        AND c.visibility = 'public'
    )
  );
