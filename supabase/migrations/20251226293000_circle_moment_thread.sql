-- Circle videos can be pinned and carry an attached journey, routine, product or shelf item.
-- Comments on those videos can attach the author's journey, routine, shelf, a product, or a progress photo.
-- A Circle owner or moderator can reply with a tailored routine. Only the member who asked can accept it.
-- Progress photos stay private unless the owner attaches one to a comment.

ALTER TABLE public.moments
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz;

ALTER TABLE public.moment_comments
  ADD COLUMN IF NOT EXISTS attach_kind text,
  ADD COLUMN IF NOT EXISTS circle_journey_id uuid REFERENCES public.circle_journeys (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS routine_id uuid REFERENCES public.routines (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS shelf_item_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS progress_photo_id uuid REFERENCES public.routine_progress_photos (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz,
  ADD COLUMN IF NOT EXISTS routine_offer jsonb,
  ADD COLUMN IF NOT EXISTS offer_status text;

ALTER TABLE public.moment_comments DROP CONSTRAINT IF EXISTS moment_comments_attach_kind_check;
ALTER TABLE public.moment_comments
  ADD CONSTRAINT moment_comments_attach_kind_check
  CHECK (attach_kind IS NULL OR attach_kind = ANY (ARRAY['journey', 'routine', 'shelf', 'product', 'progress']));

ALTER TABLE public.moment_comments DROP CONSTRAINT IF EXISTS moment_comments_offer_status_check;
ALTER TABLE public.moment_comments
  ADD CONSTRAINT moment_comments_offer_status_check
  CHECK (offer_status IS NULL OR offer_status = ANY (ARRAY['pending', 'accepted', 'declined']));

CREATE INDEX IF NOT EXISTS moments_circle_pinned_idx
  ON public.moments (circle_id, pinned_at DESC NULLS LAST, created_at DESC);

CREATE OR REPLACE FUNCTION public.circle_owner_verified(p_circle_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.circles c
    JOIN public.owner_verifications v ON v.user_id = c.owner_id
    WHERE c.id = p_circle_id
      AND v.status = 'verified'
  );
$$;

CREATE OR REPLACE FUNCTION public.set_moment_pin(p_moment_id uuid, p_pinned boolean)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_circle uuid;
  v_pinned timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT circle_id INTO v_circle FROM public.moments WHERE id = p_moment_id AND status = 'published';
  IF v_circle IS NULL OR NOT public.circle_is_privileged(v_circle) THEN
    RAISE EXCEPTION 'Only the Circle owner or a moderator can pin a video';
  END IF;
  UPDATE public.moments
  SET pinned_at = CASE WHEN p_pinned THEN now() ELSE NULL END,
      updated_at = now()
  WHERE id = p_moment_id
  RETURNING pinned_at INTO v_pinned;
  RETURN v_pinned;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_moment_card(
  p_moment_id uuid,
  p_circle_journey_id uuid DEFAULT NULL,
  p_routine_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_moment public.moments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_moment FROM public.moments WHERE id = p_moment_id AND status = 'published';
  IF NOT FOUND OR v_moment.circle_id IS NULL THEN RAISE EXCEPTION 'Moment unavailable'; END IF;
  IF v_moment.author_id <> auth.uid() AND NOT public.circle_is_privileged(v_moment.circle_id) THEN
    RAISE EXCEPTION 'Only the author or a Circle moderator can attach a card';
  END IF;
  IF p_circle_journey_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_journeys j WHERE j.id = p_circle_journey_id AND j.circle_id = v_moment.circle_id
  ) THEN
    RAISE EXCEPTION 'That journey is not in this Circle';
  END IF;
  IF p_routine_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.circle_routines r WHERE r.id = p_routine_id AND r.circle_id = v_moment.circle_id
  ) THEN
    RAISE EXCEPTION 'That routine is not in this Circle';
  END IF;
  UPDATE public.moments
  SET circle_journey_id = p_circle_journey_id,
      routine_id = COALESCE(p_routine_id, routine_id),
      product_id = COALESCE(p_product_id, product_id),
      updated_at = now()
  WHERE id = p_moment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_moment_comment_attached(
  p_moment_id uuid,
  p_body text,
  p_parent_id uuid DEFAULT NULL,
  p_attach_kind text DEFAULT NULL,
  p_circle_journey_id uuid DEFAULT NULL,
  p_routine_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL,
  p_progress_photo_id uuid DEFAULT NULL
)
RETURNS public.moment_comments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.moment_comments;
  v_circle uuid;
  v_shelf uuid[];
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT public.moment_can_read(p_moment_id) THEN RAISE EXCEPTION 'Moment unavailable'; END IF;
  SELECT circle_id INTO v_circle FROM public.moments WHERE id = p_moment_id;
  IF v_circle IS NULL OR NOT public.circle_is_active_member(v_circle) THEN
    RAISE EXCEPTION 'Join the Circle to comment';
  END IF;

  v_row := public.add_moment_comment(p_moment_id, p_body, p_parent_id);

  IF p_attach_kind IS NULL THEN
    RETURN v_row;
  END IF;

  IF p_attach_kind = 'journey' THEN
    IF p_circle_journey_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.circle_journeys j WHERE j.id = p_circle_journey_id AND j.circle_id = v_circle
    ) THEN
      RAISE EXCEPTION 'Choose a journey in this Circle';
    END IF;
  ELSIF p_attach_kind = 'routine' THEN
    IF p_routine_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.routines r WHERE r.id = p_routine_id AND r.user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'Choose one of your routines';
    END IF;
  ELSIF p_attach_kind = 'shelf' THEN
    SELECT coalesce(array_agg(id), '{}') INTO v_shelf
    FROM public.shelf_items
    WHERE user_id = v_uid AND status = 'active';
    IF coalesce(array_length(v_shelf, 1), 0) = 0 THEN
      RAISE EXCEPTION 'Your shelf is empty';
    END IF;
  ELSIF p_attach_kind = 'product' THEN
    IF p_product_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = p_product_id) THEN
      RAISE EXCEPTION 'Choose a product';
    END IF;
  ELSIF p_attach_kind = 'progress' THEN
    IF p_progress_photo_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.routine_progress_photos ph WHERE ph.id = p_progress_photo_id AND ph.user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'Choose one of your progress photos';
    END IF;
  ELSE
    RAISE EXCEPTION 'That attachment is not supported';
  END IF;

  UPDATE public.moment_comments
  SET attach_kind = p_attach_kind,
      circle_journey_id = CASE WHEN p_attach_kind = 'journey' THEN p_circle_journey_id ELSE NULL END,
      routine_id = CASE WHEN p_attach_kind = 'routine' THEN p_routine_id ELSE NULL END,
      shelf_item_ids = CASE WHEN p_attach_kind = 'shelf' THEN v_shelf ELSE '{}' END,
      product_id = CASE WHEN p_attach_kind = 'product' THEN p_product_id ELSE NULL END,
      progress_photo_id = CASE WHEN p_attach_kind = 'progress' THEN p_progress_photo_id ELSE NULL END
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_moment_thread(p_moment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_moment public.moments%ROWTYPE;
BEGIN
  IF NOT public.moment_can_read(p_moment_id) THEN
    RAISE EXCEPTION 'Moment unavailable';
  END IF;
  SELECT * INTO v_moment FROM public.moments WHERE id = p_moment_id;

  RETURN jsonb_build_object(
    'moment', jsonb_build_object(
      'id', v_moment.id,
      'authorId', v_moment.author_id,
      'circleId', v_moment.circle_id,
      'body', v_moment.body,
      'createdAt', v_moment.created_at,
      'pinnedAt', v_moment.pinned_at,
      'circleJourneyId', v_moment.circle_journey_id,
      'routineId', v_moment.routine_id,
      'productId', v_moment.product_id,
      'journeyTitle', (SELECT title FROM public.circle_journeys WHERE id = v_moment.circle_journey_id),
      'journeyDay', (
        SELECT CASE
          WHEN j.start_at IS NULL THEN NULL
          ELSE greatest(1, (CURRENT_DATE - j.start_at::date) + 1)
        END
        FROM public.circle_journeys j WHERE j.id = v_moment.circle_journey_id
      ),
      'journeyDays', (SELECT target_value FROM public.circle_journeys WHERE id = v_moment.circle_journey_id),
      'journeyParticipants', (
        SELECT count(*)::int FROM public.circle_journey_participations p
        WHERE p.circle_journey_id = v_moment.circle_journey_id
      ),
      'routineName', (SELECT name FROM public.circle_routines WHERE id = v_moment.routine_id),
      'productName', (SELECT canonical_name FROM public.products WHERE id = v_moment.product_id)
    ),
    'comments', coalesce((
      SELECT jsonb_agg(item ORDER BY pinned DESC, created_at ASC)
      FROM (
        SELECT
          (c.pinned_at IS NOT NULL) AS pinned,
          c.created_at,
          jsonb_build_object(
            'id', c.id,
            'authorId', c.author_id,
            'parentId', c.parent_id,
            'body', c.body,
            'createdAt', c.created_at,
            'pinnedAt', c.pinned_at,
            'attachKind', c.attach_kind,
            'circleJourneyId', c.circle_journey_id,
            'routineId', c.routine_id,
            'productId', c.product_id,
            'progressPhotoId', c.progress_photo_id,
            'progressPath', (
              SELECT ph.storage_path FROM public.routine_progress_photos ph WHERE ph.id = c.progress_photo_id
            ),
            'offer', c.routine_offer,
            'offerStatus', c.offer_status,
            'journeyTitle', (SELECT title FROM public.circle_journeys WHERE id = c.circle_journey_id),
            'routineName', (SELECT name FROM public.routines WHERE id = c.routine_id),
            'productName', (SELECT canonical_name FROM public.products WHERE id = c.product_id),
            'shelf', CASE WHEN c.attach_kind = 'shelf' THEN (
              SELECT coalesce(jsonb_agg(jsonb_build_object(
                'id', s.id,
                'name', coalesce(pr.canonical_name, 'Product'),
                'brand', coalesce(pr.brand_name, ''),
                'image', coalesce(pr.metadata->>'image_url', '')
              )), '[]'::jsonb)
              FROM public.shelf_items s
              LEFT JOIN public.product_variants pv ON pv.id = s.variant_id
              LEFT JOIN public.products pr ON pr.id = pv.product_id
              WHERE s.id = ANY (c.shelf_item_ids)
            ) ELSE '[]'::jsonb END
          ) AS item
        FROM public.moment_comments c
        WHERE c.moment_id = p_moment_id AND c.status = 'published'
      ) rows
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.offer_comment_routine(
  p_comment_id uuid,
  p_items jsonb,
  p_note text DEFAULT NULL,
  p_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comment public.moment_comments%ROWTYPE;
  v_circle uuid;
  v_reply public.moment_comments;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_comment FROM public.moment_comments WHERE id = p_comment_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Comment unavailable'; END IF;
  SELECT circle_id INTO v_circle FROM public.moments WHERE id = v_comment.moment_id;
  IF v_circle IS NULL OR NOT public.circle_is_privileged(v_circle) THEN
    RAISE EXCEPTION 'Only the Circle owner or a moderator can offer a routine';
  END IF;
  IF v_comment.author_id = auth.uid() THEN
    RAISE EXCEPTION 'Offer a routine on someone else''s comment';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Add at least one product';
  END IF;

  v_reply := public.add_moment_comment(
    v_comment.moment_id,
    coalesce(nullif(btrim(p_note), ''), 'Here is a routine you can use.'),
    v_comment.id
  );

  UPDATE public.moment_comments
  SET routine_offer = jsonb_build_object(
        'name', coalesce(nullif(btrim(p_name), ''), 'Custom routine'),
        'note', nullif(btrim(coalesce(p_note, '')), ''),
        'items', p_items,
        'forUser', v_comment.author_id
      ),
      offer_status = 'pending'
  WHERE id = v_reply.id;

  RETURN v_reply.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_comment_routine(p_comment_id uuid, p_accept boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comment public.moment_comments%ROWTYPE;
  v_for uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_comment FROM public.moment_comments WHERE id = p_comment_id AND status = 'published';
  IF NOT FOUND OR v_comment.routine_offer IS NULL OR v_comment.offer_status <> 'pending' THEN
    RAISE EXCEPTION 'That routine offer is not open';
  END IF;
  v_for := (v_comment.routine_offer->>'forUser')::uuid;
  IF v_for IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the member who asked can use this routine';
  END IF;
  UPDATE public.moment_comments
  SET offer_status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END
  WHERE id = p_comment_id;
  RETURN CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.pin_moment_comment(p_comment_id uuid, p_pinned boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_circle uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT m.circle_id INTO v_circle
  FROM public.moment_comments c
  JOIN public.moments m ON m.id = c.moment_id
  WHERE c.id = p_comment_id AND c.status = 'published';
  IF v_circle IS NULL OR NOT public.circle_is_privileged(v_circle) THEN
    RAISE EXCEPTION 'Only the Circle owner or a moderator can pin a reply';
  END IF;
  UPDATE public.moment_comments
  SET pinned_at = CASE WHEN p_pinned THEN now() ELSE NULL END
  WHERE id = p_comment_id;
END;
$$;

DROP POLICY IF EXISTS routine_progress_photos_comment_share ON public.routine_progress_photos;
CREATE POLICY routine_progress_photos_comment_share ON public.routine_progress_photos
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.moment_comments c
      WHERE c.progress_photo_id = routine_progress_photos.id
        AND c.status = 'published'
        AND public.moment_can_read(c.moment_id)
    )
  );

DROP POLICY IF EXISTS routine_progress_comment_share ON storage.objects;
CREATE POLICY routine_progress_comment_share ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'routine-progress'
    AND EXISTS (
      SELECT 1
      FROM public.routine_progress_photos ph
      JOIN public.moment_comments c ON c.progress_photo_id = ph.id
      WHERE ph.storage_path = name
        AND c.status = 'published'
        AND public.moment_can_read(c.moment_id)
    )
  );

REVOKE ALL ON FUNCTION public.circle_owner_verified(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_moment_pin(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.attach_moment_card(uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_moment_comment_attached(uuid, text, uuid, text, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_moment_thread(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.offer_comment_routine(uuid, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_comment_routine(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pin_moment_comment(uuid, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.circle_owner_verified(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_moment_pin(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.attach_moment_card(uuid, uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_moment_comment_attached(uuid, text, uuid, text, uuid, uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_moment_thread(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.offer_comment_routine(uuid, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_comment_routine(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pin_moment_comment(uuid, boolean) TO authenticated;
