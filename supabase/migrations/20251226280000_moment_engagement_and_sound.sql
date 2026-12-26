-- Durable moment likes, saves, reposts, comments, follows, sound, and notifications.

ALTER TABLE public.moment_media DROP CONSTRAINT IF EXISTS moment_media_type_check;
ALTER TABLE public.moment_media
  ADD CONSTRAINT moment_media_type_check
  CHECK (media_type = ANY (ARRAY['image'::text, 'video'::text, 'audio'::text]));

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/quicktime', 'video/webm',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'
]
WHERE id = 'circle-media';

CREATE TABLE IF NOT EXISTS public.moment_reactions (
  moment_id uuid NOT NULL REFERENCES public.moments (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (moment_id, user_id, kind),
  CONSTRAINT moment_reactions_kind_check CHECK (kind = ANY (ARRAY['like'::text, 'save'::text, 'repost'::text]))
);

CREATE INDEX IF NOT EXISTS moment_reactions_user_kind_idx
  ON public.moment_reactions (user_id, kind, created_at DESC);

CREATE TABLE IF NOT EXISTS public.moment_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moment_id uuid NOT NULL REFERENCES public.moments (id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.moment_comments (id) ON DELETE CASCADE,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT moment_comments_body_check CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  CONSTRAINT moment_comments_status_check CHECK (status = ANY (ARRAY['published'::text, 'hidden'::text, 'removed'::text]))
);

CREATE INDEX IF NOT EXISTS moment_comments_moment_created_idx
  ON public.moment_comments (moment_id, created_at);

CREATE TABLE IF NOT EXISTS public.moment_comment_likes (
  comment_id uuid NOT NULL REFERENCES public.moment_comments (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.profile_follows (
  follower_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  followee_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT profile_follows_not_self CHECK (follower_id <> followee_id)
);

CREATE INDEX IF NOT EXISTS profile_follows_followee_idx
  ON public.profile_follows (followee_id, created_at DESC);

ALTER TABLE public.moment_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moment_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moment_comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_follows ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.moment_can_read(p_moment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.moments m
    WHERE m.id = p_moment_id AND public.moment_readable(m)
  );
$$;

REVOKE ALL ON FUNCTION public.moment_can_read(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.moment_can_read(uuid) TO anon, authenticated;

CREATE POLICY moment_reactions_read ON public.moment_reactions
  FOR SELECT TO anon, authenticated
  USING (public.moment_can_read(moment_id));

CREATE POLICY moment_reactions_write ON public.moment_reactions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND public.moment_can_read(moment_id));

CREATE POLICY moment_comments_read ON public.moment_comments
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND public.moment_can_read(moment_id));

CREATE POLICY moment_comments_insert ON public.moment_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND status = 'published'
    AND public.moment_can_read(moment_id)
  );

CREATE POLICY moment_comments_update_own ON public.moment_comments
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

CREATE POLICY moment_comment_likes_read ON public.moment_comment_likes
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.moment_comments c
      WHERE c.id = comment_id AND c.status = 'published' AND public.moment_can_read(c.moment_id)
    )
  );

CREATE POLICY moment_comment_likes_write ON public.moment_comment_likes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.moment_comments c
      WHERE c.id = comment_id AND c.status = 'published' AND public.moment_can_read(c.moment_id)
    )
  );

CREATE POLICY profile_follows_read ON public.profile_follows
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY profile_follows_write ON public.profile_follows
  FOR ALL TO authenticated
  USING (follower_id = auth.uid())
  WITH CHECK (follower_id = auth.uid());

GRANT SELECT ON public.moment_reactions TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.moment_reactions TO authenticated;
GRANT SELECT ON public.moment_comments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.moment_comments TO authenticated;
GRANT SELECT ON public.moment_comment_likes TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.moment_comment_likes TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.profile_follows TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_user(
  p_user_id uuid,
  p_type text,
  p_dedupe text,
  p_title text,
  p_body text,
  p_payload jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RETURN;
  END IF;
  INSERT INTO public.user_in_app_notifications (user_id, notification_type, dedupe_key, title, body, payload)
  VALUES (p_user_id, p_type, p_dedupe, p_title, p_body, coalesce(p_payload, '{}'::jsonb))
  ON CONFLICT (user_id, dedupe_key) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_user(uuid, text, text, text, text, jsonb) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.react_moment(p_moment_id uuid, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_author uuid;
  v_on boolean;
  v_likes integer;
  v_saves integer;
  v_reposts integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF p_kind NOT IN ('like', 'save', 'repost') THEN
    RAISE EXCEPTION 'Unknown reaction';
  END IF;
  IF NOT public.moment_can_read(p_moment_id) THEN
    RAISE EXCEPTION 'Moment unavailable';
  END IF;

  SELECT author_id INTO v_author FROM public.moments WHERE id = p_moment_id;

  IF EXISTS (
    SELECT 1 FROM public.moment_reactions
    WHERE moment_id = p_moment_id AND user_id = v_uid AND kind = p_kind
  ) THEN
    DELETE FROM public.moment_reactions
    WHERE moment_id = p_moment_id AND user_id = v_uid AND kind = p_kind;
    v_on := false;
  ELSE
    INSERT INTO public.moment_reactions (moment_id, user_id, kind)
    VALUES (p_moment_id, v_uid, p_kind);
    v_on := true;
    IF p_kind IN ('like', 'repost') THEN
      PERFORM public.notify_user(
        v_author,
        'moment_' || p_kind,
        'moment_' || p_kind || ':' || p_moment_id::text || ':' || v_uid::text,
        CASE WHEN p_kind = 'like' THEN 'New like' ELSE 'New repost' END,
        CASE WHEN p_kind = 'like' THEN 'Someone liked your moment.' ELSE 'Someone reposted your moment.' END,
        jsonb_build_object('moment_id', p_moment_id, 'actor_id', v_uid)
      );
    END IF;
  END IF;

  SELECT
    count(*) FILTER (WHERE kind = 'like'),
    count(*) FILTER (WHERE kind = 'save'),
    count(*) FILTER (WHERE kind = 'repost')
  INTO v_likes, v_saves, v_reposts
  FROM public.moment_reactions
  WHERE moment_id = p_moment_id;

  RETURN jsonb_build_object(
    'on', v_on,
    'likes', v_likes,
    'saves', v_saves,
    'reposts', v_reposts
  );
END;
$$;

REVOKE ALL ON FUNCTION public.react_moment(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.react_moment(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.add_moment_comment(
  p_moment_id uuid,
  p_body text,
  p_parent_id uuid DEFAULT NULL
)
RETURNS public.moment_comments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.moment_comments;
  v_author uuid;
  v_parent_author uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF NOT public.moment_can_read(p_moment_id) THEN
    RAISE EXCEPTION 'Moment unavailable';
  END IF;
  IF char_length(btrim(coalesce(p_body, ''))) < 1 THEN
    RAISE EXCEPTION 'Comment is empty';
  END IF;
  IF p_parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.moment_comments
    WHERE id = p_parent_id AND moment_id = p_moment_id AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'Reply target unavailable';
  END IF;

  INSERT INTO public.moment_comments (moment_id, author_id, parent_id, body)
  VALUES (p_moment_id, v_uid, p_parent_id, btrim(p_body))
  RETURNING * INTO v_row;

  SELECT author_id INTO v_author FROM public.moments WHERE id = p_moment_id;
  PERFORM public.notify_user(
    v_author,
    'moment_comment',
    'moment_comment:' || v_row.id::text,
    'New comment',
    left(v_row.body, 140),
    jsonb_build_object('moment_id', p_moment_id, 'comment_id', v_row.id, 'actor_id', v_uid)
  );

  IF p_parent_id IS NOT NULL THEN
    SELECT author_id INTO v_parent_author FROM public.moment_comments WHERE id = p_parent_id;
    IF v_parent_author IS DISTINCT FROM v_author THEN
      PERFORM public.notify_user(
        v_parent_author,
        'moment_reply',
        'moment_reply:' || v_row.id::text,
        'New reply',
        left(v_row.body, 140),
        jsonb_build_object('moment_id', p_moment_id, 'comment_id', v_row.id, 'actor_id', v_uid)
      );
    END IF;
  END IF;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.add_moment_comment(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_moment_comment(uuid, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.toggle_moment_comment_like(p_comment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_moment uuid;
  v_on boolean;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  SELECT moment_id INTO v_moment
  FROM public.moment_comments
  WHERE id = p_comment_id AND status = 'published';
  IF v_moment IS NULL OR NOT public.moment_can_read(v_moment) THEN
    RAISE EXCEPTION 'Comment unavailable';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.moment_comment_likes
    WHERE comment_id = p_comment_id AND user_id = v_uid
  ) THEN
    DELETE FROM public.moment_comment_likes
    WHERE comment_id = p_comment_id AND user_id = v_uid;
    v_on := false;
  ELSE
    INSERT INTO public.moment_comment_likes (comment_id, user_id) VALUES (p_comment_id, v_uid);
    v_on := true;
  END IF;

  SELECT count(*) INTO v_count FROM public.moment_comment_likes WHERE comment_id = p_comment_id;
  RETURN jsonb_build_object('on', v_on, 'likes', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_moment_comment_like(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_moment_comment_like(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.toggle_profile_follow(p_followee_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_on boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF p_followee_id IS NULL OR p_followee_id = v_uid THEN
    RAISE EXCEPTION 'Cannot follow this profile';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.profile_follows
    WHERE follower_id = v_uid AND followee_id = p_followee_id
  ) THEN
    DELETE FROM public.profile_follows
    WHERE follower_id = v_uid AND followee_id = p_followee_id;
    v_on := false;
  ELSE
    INSERT INTO public.profile_follows (follower_id, followee_id)
    VALUES (v_uid, p_followee_id);
    v_on := true;
    PERFORM public.notify_user(
      p_followee_id,
      'profile_follow',
      'profile_follow:' || v_uid::text,
      'New follower',
      'Someone started following you.',
      jsonb_build_object('actor_id', v_uid)
    );
  END IF;

  RETURN jsonb_build_object(
    'on', v_on,
    'followers', (SELECT count(*) FROM public.profile_follows WHERE followee_id = p_followee_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_profile_follow(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_profile_follow(uuid) TO authenticated;
