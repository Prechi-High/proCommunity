-- Allow logged-out (anon) clients to list public active Circles on Discover.
-- circles_public_read applies only TO authenticated; the browser uses the anon JWT before sign-in.

DROP POLICY IF EXISTS circles_anon_public_discover ON public.circles;
CREATE POLICY circles_anon_public_discover ON public.circles
  FOR SELECT TO anon
  USING (status = 'active' AND visibility = 'public');

GRANT SELECT ON public.circles TO anon;