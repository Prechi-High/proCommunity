-- Safely expose attached journey and routine card metadata for readable circle_content_replies
-- so members (and public-circle visitors) see the same dynamic attachment cards as the comment author.

CREATE OR REPLACE FUNCTION public.get_circle_reply_attachments(p_reply_ids uuid[])
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH parsed AS (
    SELECT
      cr.id AS reply_id,
      cr.author_id,
      cr.content_id,
      NULLIF(substring(cr.body FROM '\[\[attach:journey:([0-9a-fA-F-]{36})\]\]'), '')::uuid AS journey_id,
      NULLIF(substring(cr.body FROM '\[\[attach:routine:([0-9a-fA-F-]{36})\]\]'), '')::uuid AS routine_id
    FROM public.circle_content_replies cr
    WHERE cr.id = ANY(COALESCE(p_reply_ids, '{}'::uuid[]))
      AND cr.status = 'published'
      AND public.circle_can_read_content(cr.content_id)
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'replyId', p.reply_id,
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
  FROM parsed p
  LEFT JOIN public.journeys j
    ON j.id = p.journey_id
    AND (
      j.user_id = p.author_id
      OR j.visibility IN ('public', 'circle')
    )
  LEFT JOIN public.routines r
    ON r.id = p.routine_id
    AND r.user_id = p.author_id
  WHERE p.journey_id IS NOT NULL OR p.routine_id IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_circle_reply_attachments(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_reply_attachments(uuid[]) TO authenticated, anon;
