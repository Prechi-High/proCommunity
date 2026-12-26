-- Daily series for the creator analytics chart. Privileged circle staff only.

CREATE OR REPLACE FUNCTION public.get_circle_analytics_series(p_circle_id uuid, p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_days integer;
  v_start date;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  v_days := CASE
    WHEN p_days IS NULL OR p_days <= 0 THEN 90
    ELSE LEAST(GREATEST(p_days, 1), 90)
  END;
  v_start := (CURRENT_DATE - (v_days - 1));

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'day', d.day,
    'members', (
      SELECT count(*) FROM public.circle_members m
      WHERE m.circle_id = p_circle_id AND m.status = 'active' AND m.joined_at::date = d.day
    ),
    'checkins', (
      SELECT count(*)
      FROM public.circle_checkins ch
      JOIN public.circle_activities a ON a.id = ch.activity_id
      WHERE a.circle_id = p_circle_id AND ch.created_at::date = d.day
    ) + (
      SELECT count(*)
      FROM public.routine_sessions s
      JOIN public.routines r ON r.id = s.routine_id
      WHERE r.source_circle_id = p_circle_id
        AND s.status = 'completed'
        AND s.completed_at::date = d.day
    )
  ) ORDER BY d.day), '[]'::jsonb)
  INTO v_result
  FROM generate_series(v_start, CURRENT_DATE, interval '1 day') AS d(day);

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_circle_analytics_series(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_circle_analytics_series(uuid, integer) TO authenticated;
