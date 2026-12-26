-- Uploads were limited only by object ownership, so any signed-in user could
-- write anywhere in the bucket. Objects now live under the uploader's folder,
-- and a circle folder additionally requires active membership.
CREATE OR REPLACE FUNCTION public.circle_media_writable(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT strpos(p_name, '..') = 0
    AND split_part(p_name, '/', 1) = auth.uid()::text
    AND CASE
      WHEN split_part(p_name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN public.circle_is_active_member(split_part(p_name, '/', 2)::uuid)
      ELSE true
    END;
$$;

REVOKE ALL ON FUNCTION public.circle_media_writable(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.circle_media_writable(text) TO authenticated;

DROP POLICY IF EXISTS circle_media_insert ON storage.objects;
CREATE POLICY circle_media_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'circle-media' AND owner = auth.uid() AND public.circle_media_writable(name));

DROP POLICY IF EXISTS circle_media_update ON storage.objects;
CREATE POLICY circle_media_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'circle-media' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'circle-media' AND owner = auth.uid() AND public.circle_media_writable(name));
