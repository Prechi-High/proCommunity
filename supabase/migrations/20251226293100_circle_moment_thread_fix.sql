-- Moment routine_id points at a personal routine. Participant counts should include only people still in the journey.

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
        WHERE p.circle_journey_id = v_moment.circle_journey_id AND p.status = 'active'
      ),
      'routineName', coalesce(
        (SELECT name FROM public.routines WHERE id = v_moment.routine_id),
        (SELECT name FROM public.circle_routines WHERE id = v_moment.routine_id)
      ),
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

REVOKE ALL ON FUNCTION public.list_moment_thread(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_moment_thread(uuid) TO authenticated;
