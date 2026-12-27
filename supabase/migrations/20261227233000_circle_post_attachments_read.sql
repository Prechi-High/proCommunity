-- Safely expose attached journey and routine card metadata for readable circle_content posts
-- so members (and public-circle visitors) see the same dynamic attachment cards as the post author.

CREATE OR REPLACE FUNCTION public.get_circle_post_attachments(p_content_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'contentId', cc.id,
        'journey', CASE
          WHEN j.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', j.id,
            'title', j.title,
            'targetType', j.target_type,
            'targetValue', j.target_value,
            'startedAt', j.started_at,
            'status', j.status,
            'circleJourneyId', j.circle_journey_id,
            'image', j.legacy_image
          )
        END,
        'routine', CASE
          WHEN r.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', r.id,
            'title', r.name,
            'goalLabel', r.goal_label,
            'status', r.status,
            'startAt', r.start_at,
            'plannedEndAt', r.planned_end_at,
            'sourceCircleRoutineId', r.source_circle_routine_id,
            'stepCount', jsonb_array_length(COALESCE(public.routine_plan_items(r.id), '[]'::jsonb))
          )
        END
      )
    ),
    '[]'::jsonb
  )
  FROM public.circle_content cc
  LEFT JOIN public.journeys j
    ON j.id = cc.journey_id
    AND (
      j.user_id = cc.author_id
      OR j.visibility IN ('public', 'circle')
    )
  LEFT JOIN public.routines r
    ON r.id = cc.routine_id
    AND r.user_id = cc.author_id
  WHERE cc.id = ANY(COALESCE(p_content_ids, '{}'::uuid[]))
    AND public.circle_can_read_content(cc.id)
    AND (cc.journey_id IS NOT NULL OR cc.routine_id IS NOT NULL);
$$;

REVOKE ALL ON FUNCTION public.get_circle_post_attachments(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_post_attachments(uuid[]) TO authenticated, anon;
