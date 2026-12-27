-- Let members read all reactions on content they can see, so like/save/reshare
-- counts include everyone. Writes stay limited to the caller's own rows.

DROP POLICY IF EXISTS circle_content_reactions_rw ON public.circle_content_reactions;

CREATE POLICY circle_content_reactions_read ON public.circle_content_reactions
  FOR SELECT TO authenticated
  USING (
    public.circle_can_read_content(content_id)
    AND public.circle_is_active_member((
      SELECT circle_id FROM public.circle_content WHERE id = content_id
    ))
  );

CREATE POLICY circle_content_reactions_write ON public.circle_content_reactions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND public.circle_can_read_content(content_id)
    AND public.circle_is_active_member((
      SELECT circle_id FROM public.circle_content WHERE id = content_id
    ))
  );
