-- Sharded reaction/reshare counters + atomic single-RPC toggle and batched summary reads.
-- Designed for high concurrency (1M+ users reacting/resharing the same viral post):
--   1. Writes spread across 64 shard rows per (content_id, reaction_type) instead of 1 hot row lock.
--   2. Reads sum at most 64 shard rows per (content_id, reaction_type) instead of scanning 1M+ rows.
--   3. Single-round-trip atomic toggle_circle_reaction RPC eliminates 3-step client race conditions.

CREATE TABLE IF NOT EXISTS public.circle_content_reaction_shards (
  content_id uuid NOT NULL REFERENCES public.circle_content (id) ON DELETE CASCADE,
  reaction_type text NOT NULL,
  shard_id smallint NOT NULL CHECK (shard_id >= 0 AND shard_id < 64),
  delta bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (content_id, reaction_type, shard_id)
);

CREATE INDEX IF NOT EXISTS circle_content_reactions_user_content_idx
  ON public.circle_content_reactions (user_id, content_id, reaction_type);

ALTER TABLE public.circle_content_reaction_shards ENABLE ROW LEVEL SECURITY;

-- Backfill shards from existing reactions idempotently.
INSERT INTO public.circle_content_reaction_shards (content_id, reaction_type, shard_id, delta)
SELECT
  content_id,
  reaction_type,
  (abs(hashtext(user_id::text)) % 64)::smallint AS shard_id,
  count(*)::bigint AS delta
FROM public.circle_content_reactions
GROUP BY content_id, reaction_type, (abs(hashtext(user_id::text)) % 64)::smallint
ON CONFLICT (content_id, reaction_type, shard_id)
DO UPDATE SET delta = EXCLUDED.delta;

CREATE OR REPLACE FUNCTION public.toggle_circle_reaction(
  p_content_id uuid,
  p_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_circle_id uuid;
  v_shard smallint;
  v_deleted integer := 0;
  v_inserted integer := 0;
  v_on boolean;
  v_delta bigint;
  v_count bigint;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required.' USING ERRCODE = '42501';
  END IF;

  IF p_type NOT IN ('like', 'save', 'reshare') THEN
    RAISE EXCEPTION 'Unsupported reaction type.' USING ERRCODE = '22023';
  END IF;

  SELECT c.circle_id
  INTO v_circle_id
  FROM public.circle_content c
  WHERE c.id = p_content_id;

  IF v_circle_id IS NULL THEN
    RAISE EXCEPTION 'Post not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.circle_can_read_content(p_content_id)
     OR NOT public.circle_is_active_member(v_circle_id) THEN
    RAISE EXCEPTION 'Not permitted to react to this post.' USING ERRCODE = '42501';
  END IF;

  v_shard := (abs(hashtext(v_uid::text)) % 64)::smallint;

  DELETE FROM public.circle_content_reactions
  WHERE content_id = p_content_id
    AND user_id = v_uid
    AND reaction_type = p_type;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  IF v_deleted > 0 THEN
    v_on := false;
    v_delta := -1;
  ELSE
    INSERT INTO public.circle_content_reactions (content_id, user_id, reaction_type)
    VALUES (p_content_id, v_uid, p_type)
    ON CONFLICT (content_id, user_id, reaction_type) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    v_on := true;
    v_delta := CASE WHEN v_inserted > 0 THEN 1 ELSE 0 END;
  END IF;

  IF v_delta <> 0 THEN
    INSERT INTO public.circle_content_reaction_shards (content_id, reaction_type, shard_id, delta)
    VALUES (p_content_id, p_type, v_shard, GREATEST(0, v_delta))
    ON CONFLICT (content_id, reaction_type, shard_id)
    DO UPDATE SET delta = GREATEST(0, public.circle_content_reaction_shards.delta + v_delta);
  END IF;

  SELECT COALESCE(SUM(s.delta), 0)::bigint
  INTO v_count
  FROM public.circle_content_reaction_shards s
  WHERE s.content_id = p_content_id
    AND s.reaction_type = p_type;

  RETURN jsonb_build_object('on', v_on, 'count', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_circle_reaction_summaries(
  p_content_ids uuid[]
)
RETURNS TABLE (
  content_id uuid,
  reaction_type text,
  total_count bigint,
  is_mine boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH requested AS (
    SELECT DISTINCT unnest(p_content_ids) AS content_id
  ),
  visible AS (
    SELECT r.content_id
    FROM requested r
    WHERE public.circle_can_read_content(r.content_id)
  ),
  counts AS (
    SELECT
      s.content_id,
      s.reaction_type,
      COALESCE(SUM(s.delta), 0)::bigint AS total_count
    FROM public.circle_content_reaction_shards s
    JOIN visible v ON v.content_id = s.content_id
    GROUP BY s.content_id, s.reaction_type
    HAVING SUM(s.delta) > 0
  ),
  mine AS (
    SELECT
      r.content_id,
      r.reaction_type
    FROM public.circle_content_reactions r
    JOIN visible v ON v.content_id = r.content_id
    WHERE auth.uid() IS NOT NULL
      AND r.user_id = auth.uid()
  )
  SELECT
    COALESCE(c.content_id, m.content_id) AS content_id,
    COALESCE(c.reaction_type, m.reaction_type) AS reaction_type,
    COALESCE(c.total_count, 0)::bigint AS total_count,
    (m.content_id IS NOT NULL) AS is_mine
  FROM counts c
  FULL OUTER JOIN mine m
    ON c.content_id = m.content_id
   AND c.reaction_type = m.reaction_type;
$$;

REVOKE ALL ON FUNCTION public.toggle_circle_reaction(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_circle_reaction(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_circle_reaction_summaries(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle_reaction_summaries(uuid[]) TO anon, authenticated;
