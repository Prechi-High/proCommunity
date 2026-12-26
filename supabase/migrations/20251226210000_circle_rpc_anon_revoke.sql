-- Supabase grants anon EXECUTE by default; REVOKE FROM PUBLIC does not remove it.
REVOKE EXECUTE ON FUNCTION public.get_circle_analytics(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_circle_audience_insights(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_circle_member_directory(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.join_circle_journey_program(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.leave_circle(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_circle_member_status(uuid, uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.update_circle_identity(uuid, text, text, text, text, text, text, text, boolean) FROM anon;
