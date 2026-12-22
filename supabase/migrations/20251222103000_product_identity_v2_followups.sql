-- Product Identity v2 follow-ups: in-app notifications + near-finish dedupe

CREATE TABLE IF NOT EXISTS public.user_in_app_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  notification_type text NOT NULL,
  dedupe_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_in_app_notifications_dedupe UNIQUE (user_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS user_in_app_notifications_user_created_idx
  ON public.user_in_app_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_in_app_notifications_unread_idx
  ON public.user_in_app_notifications (user_id)
  WHERE read_at IS NULL;

COMMENT ON TABLE public.user_in_app_notifications IS
  'Durable in-app notification feed (near-finish depletion, etc.). FCM/web push is future work.';

ALTER TABLE public.user_in_app_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_in_app_notifications_select_own ON public.user_in_app_notifications;
CREATE POLICY user_in_app_notifications_select_own
  ON public.user_in_app_notifications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS user_in_app_notifications_update_own ON public.user_in_app_notifications;
CREATE POLICY user_in_app_notifications_update_own
  ON public.user_in_app_notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, UPDATE ON public.user_in_app_notifications TO authenticated;
GRANT ALL ON public.user_in_app_notifications TO service_role;