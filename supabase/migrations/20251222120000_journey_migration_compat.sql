-- Journey × Routine × Circle — Phase A/B compatibility (JRN-002–004)

-- Personal journeys (longitudinal goal container)
CREATE TABLE IF NOT EXISTS public.journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  focus jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_type text NOT NULL DEFAULT 'none',
  target_value integer,
  target_end_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  end_reason text,
  circle_id uuid,
  circle_journey_id uuid,
  visibility text NOT NULL DEFAULT 'private',
  -- Legacy / compatibility display (product-centric era)
  legacy_product_id uuid REFERENCES public.products (id),
  legacy_product_name text,
  legacy_brand text,
  legacy_image text,
  legacy_routine_id uuid REFERENCES public.routines (id),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT journeys_target_type_check CHECK (
    target_type = ANY (ARRAY['weeks'::text, 'date'::text, 'none'::text])
  ),
  CONSTRAINT journeys_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'ended'::text, 'archived'::text])
  ),
  CONSTRAINT journeys_visibility_check CHECK (
    visibility = ANY (ARRAY['private'::text, 'public'::text, 'followers'::text, 'circle'::text])
  )
);

CREATE INDEX IF NOT EXISTS journeys_user_status_idx
  ON public.journeys (user_id, status, started_at DESC);

-- Durable journey ↔ routine history (one current attachment)
CREATE TABLE IF NOT EXISTS public.journey_routines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.journeys (id) ON DELETE CASCADE,
  routine_id uuid NOT NULL REFERENCES public.routines (id) ON DELETE CASCADE,
  attached_at timestamptz NOT NULL DEFAULT now(),
  detached_at timestamptz,
  sequence_no integer NOT NULL DEFAULT 1,
  attach_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT journey_routines_sequence_positive CHECK (sequence_no >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS journey_routines_one_active_per_journey
  ON public.journey_routines (journey_id)
  WHERE detached_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS journey_routines_one_active_per_routine
  ON public.journey_routines (routine_id)
  WHERE detached_at IS NULL;

CREATE INDEX IF NOT EXISTS journey_routines_journey_seq_idx
  ON public.journey_routines (journey_id, sequence_no);

-- Journey-level milestones
CREATE TABLE IF NOT EXISTS public.journey_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.journeys (id) ON DELETE CASCADE,
  milestone_type text NOT NULL DEFAULT 'custom',
  title text NOT NULL,
  target_value numeric,
  achieved_at timestamptz,
  note text,
  photo_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS journey_milestones_journey_idx
  ON public.journey_milestones (journey_id, created_at);

-- Circle journey programs (shared goal)
CREATE TABLE IF NOT EXISTS public.circle_journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL,
  creator_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  focus jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_type text NOT NULL DEFAULT 'none',
  target_value integer,
  target_end_at timestamptz,
  routine_policy text NOT NULL DEFAULT 'open',
  product_policy text NOT NULL DEFAULT 'open',
  policy_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  linked_circle_routine_id uuid,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_journeys_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'ended'::text, 'archived'::text])
  ),
  CONSTRAINT circle_journeys_routine_policy_check CHECK (
    routine_policy = ANY (ARRAY['required'::text, 'recommended'::text, 'open'::text])
  ),
  CONSTRAINT circle_journeys_product_policy_check CHECK (
    product_policy = ANY (
      ARRAY['fixed'::text, 'approved_alternatives'::text, 'open'::text]
    )
  )
);

CREATE INDEX IF NOT EXISTS circle_journeys_circle_status_idx
  ON public.circle_journeys (circle_id, status);

-- Circle routine program definitions (template)
CREATE TABLE IF NOT EXISTS public.circle_routines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL,
  creator_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active',
  legacy_shared_routine_id uuid REFERENCES public.routines (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_routines_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'ended'::text, 'archived'::text])
  )
);

ALTER TABLE public.circle_journeys
  DROP CONSTRAINT IF EXISTS circle_journeys_linked_circle_routine_fk;

ALTER TABLE public.circle_journeys
  ADD CONSTRAINT circle_journeys_linked_circle_routine_fk
  FOREIGN KEY (linked_circle_routine_id) REFERENCES public.circle_routines (id);

-- Member participation in a Circle Journey → personal journey record
CREATE TABLE IF NOT EXISTS public.circle_journey_participations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_journey_id uuid NOT NULL REFERENCES public.circle_journeys (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  journey_id uuid NOT NULL REFERENCES public.journeys (id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_journey_participations_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'left'::text, 'ended'::text])
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS circle_journey_participations_one_active
  ON public.circle_journey_participations (user_id, circle_journey_id)
  WHERE status = 'active' AND left_at IS NULL;

-- Compatibility pointer on routines (current parent journey)
ALTER TABLE public.routines
  ADD COLUMN IF NOT EXISTS journey_id uuid REFERENCES public.journeys (id);

CREATE INDEX IF NOT EXISTS routines_journey_id_idx
  ON public.routines (journey_id)
  WHERE journey_id IS NOT NULL;

-- Backfill journey_routines from routines.journey_id when present
INSERT INTO public.journey_routines (journey_id, routine_id, attached_at, sequence_no, attach_reason)
SELECT r.journey_id, r.id, coalesce(r.start_at, r.created_at, now()), 1, 'backfill_from_routine_journey_id'
FROM public.routines r
WHERE r.journey_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.journey_routines jr
    WHERE jr.journey_id = r.journey_id AND jr.routine_id = r.id
  );

-- RLS
ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journey_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journey_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_journey_participations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS journeys_owner_all ON public.journeys;
CREATE POLICY journeys_owner_all
  ON public.journeys
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS journey_routines_via_journey ON public.journey_routines;
CREATE POLICY journey_routines_via_journey
  ON public.journey_routines
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_routines.journey_id AND j.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_routines.journey_id AND j.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS journey_milestones_via_journey ON public.journey_milestones;
CREATE POLICY journey_milestones_via_journey
  ON public.journey_milestones
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id AND j.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.journeys j
      WHERE j.id = journey_milestones.journey_id AND j.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS circle_journeys_creator ON public.circle_journeys;
CREATE POLICY circle_journeys_creator
  ON public.circle_journeys
  FOR ALL
  TO authenticated
  USING (creator_user_id = auth.uid())
  WITH CHECK (creator_user_id = auth.uid());

DROP POLICY IF EXISTS circle_routines_creator ON public.circle_routines;
CREATE POLICY circle_routines_creator
  ON public.circle_routines
  FOR ALL
  TO authenticated
  USING (creator_user_id = auth.uid())
  WITH CHECK (creator_user_id = auth.uid());

DROP POLICY IF EXISTS circle_journey_participations_owner ON public.circle_journey_participations;
CREATE POLICY circle_journey_participations_owner
  ON public.circle_journey_participations
  FOR ALL
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.circle_journeys cj
      WHERE cj.id = circle_journey_participations.circle_journey_id
        AND cj.creator_user_id = auth.uid()
    )
  )
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journeys TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_routines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_journeys TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_routines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.circle_journey_participations TO authenticated;

GRANT ALL ON public.journeys TO service_role;
GRANT ALL ON public.journey_routines TO service_role;
GRANT ALL ON public.journey_milestones TO service_role;
GRANT ALL ON public.circle_journeys TO service_role;
GRANT ALL ON public.circle_routines TO service_role;
GRANT ALL ON public.circle_journey_participations TO service_role;