-- Name and visibility stay with the owner, media paths must belong to the circle
-- or the uploader, and audience breakdowns are withheld for very small circles.

CREATE OR REPLACE FUNCTION public.update_circle_identity(
  p_circle_id uuid,
  p_name text,
  p_description text,
  p_category text,
  p_visibility text,
  p_guidelines text,
  p_background_video_path text,
  p_background_image_path text,
  p_background_audio_enabled boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_circle public.circles%ROWTYPE;
  v_path text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  SELECT * INTO v_circle FROM public.circles WHERE id = p_circle_id;
  IF p_visibility IS NOT NULL AND p_visibility NOT IN ('public', 'private') THEN
    RAISE EXCEPTION 'Invalid visibility';
  END IF;
  IF p_name IS NOT NULL AND length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Circle name is too short';
  END IF;
  IF v_circle.owner_id <> auth.uid() AND (
    (p_name IS NOT NULL AND trim(p_name) <> v_circle.name)
    OR (p_visibility IS NOT NULL AND p_visibility <> v_circle.visibility)
  ) THEN
    RAISE EXCEPTION 'Only the owner can change the name or visibility';
  END IF;
  FOREACH v_path IN ARRAY ARRAY[p_background_video_path, p_background_image_path] LOOP
    IF coalesce(v_path, '') <> '' AND split_part(v_path, '/', 2) <> p_circle_id::text THEN
      RAISE EXCEPTION 'That file does not belong to this circle';
    END IF;
  END LOOP;

  UPDATE public.circles
  SET
    name = coalesce(nullif(trim(p_name), ''), name),
    description = coalesce(p_description, description),
    category = coalesce(p_category, category),
    topic = coalesce(p_category, topic),
    visibility = coalesce(p_visibility, visibility),
    guidelines = coalesce(p_guidelines, guidelines),
    background_video_path = CASE WHEN p_background_video_path IS NULL THEN background_video_path ELSE nullif(p_background_video_path, '') END,
    background_image_path = CASE WHEN p_background_image_path IS NULL THEN background_image_path ELSE nullif(p_background_image_path, '') END,
    cover_path = CASE WHEN p_background_image_path IS NULL THEN cover_path ELSE nullif(p_background_image_path, '') END,
    background_audio_enabled = coalesce(p_background_audio_enabled, background_audio_enabled),
    updated_at = now()
  WHERE id = p_circle_id;

  RETURN p_circle_id;
END;
$$;

DROP POLICY IF EXISTS moment_media_write ON public.moment_media;
CREATE POLICY moment_media_write ON public.moment_media
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND m.author_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    split_part(storage_path, '/', 1) = (SELECT auth.uid())::text
    AND EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND m.author_id = (SELECT auth.uid()))
  );

CREATE OR REPLACE FUNCTION public.get_circle_audience_insights(p_circle_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_members integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.circle_is_privileged(p_circle_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT count(*) INTO v_members
  FROM public.circle_members
  WHERE circle_id = p_circle_id AND status = 'active';

  IF v_members < 5 THEN
    RETURN jsonb_build_object('memberCount', v_members, 'minimumMembers', 5, 'skinTypes', '[]'::jsonb, 'popularProducts', '[]'::jsonb);
  END IF;

  RETURN jsonb_build_object(
    'memberCount', v_members,
    'minimumMembers', 5,
    'skinTypes', coalesce((
      SELECT jsonb_agg(jsonb_build_object('skinType', skin_type, 'count', n, 'percent', round((n::numeric / v_members) * 100)) ORDER BY n DESC)
      FROM (
        SELECT coalesce(nullif(p.skin_type, ''), 'unknown') AS skin_type, count(*)::integer AS n
        FROM public.circle_members m
        LEFT JOIN public.profiles p ON p.id = m.user_id
        WHERE m.circle_id = p_circle_id AND m.status = 'active'
        GROUP BY 1
      ) s
    ), '[]'::jsonb),
    'popularProducts', coalesce((
      SELECT jsonb_agg(jsonb_build_object('productId', product_id, 'name', name, 'brand', brand, 'members', members) ORDER BY members DESC)
      FROM (
        SELECT pr.id AS product_id, pr.canonical_name AS name, pr.brand_name AS brand, count(DISTINCT si.user_id)::integer AS members
        FROM public.circle_members m
        JOIN public.shelf_items si ON si.user_id = m.user_id
        JOIN public.product_variants pv ON pv.id = si.variant_id
        JOIN public.products pr ON pr.id = pv.product_id
        WHERE m.circle_id = p_circle_id AND m.status = 'active'
        GROUP BY pr.id, pr.canonical_name, pr.brand_name
        HAVING count(DISTINCT si.user_id) >= 3
        ORDER BY members DESC
        LIMIT 8
      ) p
    ), '[]'::jsonb)
  );
END;
$$;
