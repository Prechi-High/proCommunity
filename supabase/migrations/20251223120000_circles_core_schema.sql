-- Unmask Circles — core schema (blueprint §3, §11, §15–16)

-- ---------------------------------------------------------------------------
-- Core identity
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.circles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  tagline text,
  topic text,
  avatar_path text,
  cover_path text,
  visibility text NOT NULL DEFAULT 'private',
  status text NOT NULL DEFAULT 'active',
  member_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circles_visibility_check CHECK (
    visibility = ANY (ARRAY['public'::text, 'private'::text])
  ),
  CONSTRAINT circles_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'archived'::text, 'suspended'::text])
  )
);

CREATE INDEX IF NOT EXISTS circles_owner_id_idx ON public.circles (owner_id);
CREATE INDEX IF NOT EXISTS circles_visibility_status_idx
  ON public.circles (visibility, status)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.circle_members (
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  status text NOT NULL DEFAULT 'active',
  joined_at timestamptz,
  approved_at timestamptz,
  left_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (circle_id, user_id),
  CONSTRAINT circle_members_role_check CHECK (
    role = ANY (ARRAY['owner'::text, 'moderator'::text, 'member'::text])
  ),
  CONSTRAINT circle_members_status_check CHECK (
    status = ANY (
      ARRAY['pending'::text, 'active'::text, 'left'::text, 'removed'::text, 'blocked'::text]
    )
  )
);

CREATE INDEX IF NOT EXISTS circle_members_circle_status_idx
  ON public.circle_members (circle_id, status);
CREATE INDEX IF NOT EXISTS circle_members_user_status_idx
  ON public.circle_members (user_id, status)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.circle_settings (
  circle_id uuid PRIMARY KEY REFERENCES public.circles (id) ON DELETE CASCADE,
  questions_enabled boolean NOT NULL DEFAULT true,
  experiences_enabled boolean NOT NULL DEFAULT true,
  moments_enabled boolean NOT NULL DEFAULT true,
  stories_enabled boolean NOT NULL DEFAULT true,
  public_story_enabled boolean NOT NULL DEFAULT false,
  story_ttl_hours integer NOT NULL DEFAULT 24,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_settings_story_ttl_positive CHECK (story_ttl_hours > 0)
);

-- ---------------------------------------------------------------------------
-- Activities (canonical Journey / Routine / Product references only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.circle_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  creator_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  description text,
  start_at timestamptz,
  end_at timestamptz,
  status text NOT NULL DEFAULT 'draft',
  journey_id uuid REFERENCES public.journeys (id) ON DELETE SET NULL,
  routine_id uuid REFERENCES public.routines (id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  circle_journey_id uuid REFERENCES public.circle_journeys (id) ON DELETE SET NULL,
  participation_mode text NOT NULL DEFAULT 'open',
  visibility text NOT NULL DEFAULT 'circle_only',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_activities_type_check CHECK (
    type = ANY (ARRAY['journey'::text, 'routine'::text, 'product'::text, 'event'::text])
  ),
  CONSTRAINT circle_activities_status_check CHECK (
    status = ANY (
      ARRAY['draft'::text, 'scheduled'::text, 'active'::text, 'completed'::text, 'closed'::text, 'archived'::text]
    )
  ),
  CONSTRAINT circle_activities_participation_mode_check CHECK (
    participation_mode = ANY (ARRAY['required'::text, 'recommended'::text, 'open'::text])
  ),
  CONSTRAINT circle_activities_visibility_check CHECK (
    visibility = ANY (ARRAY['circle_only'::text, 'circle_plus_unmask'::text])
  )
);

CREATE INDEX IF NOT EXISTS circle_activities_circle_status_start_idx
  ON public.circle_activities (circle_id, status, start_at DESC);
CREATE INDEX IF NOT EXISTS circle_activities_circle_end_idx
  ON public.circle_activities (circle_id, end_at DESC);

CREATE TABLE IF NOT EXISTS public.circle_activity_members (
  activity_id uuid NOT NULL REFERENCES public.circle_activities (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  progress_value numeric,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (activity_id, user_id),
  CONSTRAINT circle_activity_members_status_check CHECK (
    status = ANY (ARRAY['active'::text, 'completed'::text, 'left'::text])
  )
);

CREATE INDEX IF NOT EXISTS circle_activity_members_user_activity_idx
  ON public.circle_activity_members (user_id, activity_id);

-- ---------------------------------------------------------------------------
-- Unified content
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.circle_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  activity_id uuid REFERENCES public.circle_activities (id) ON DELETE SET NULL,
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL,
  visibility text NOT NULL DEFAULT 'circle_only',
  body text,
  status text NOT NULL DEFAULT 'draft',
  journey_id uuid REFERENCES public.journeys (id) ON DELETE SET NULL,
  routine_id uuid REFERENCES public.routines (id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_content_type_check CHECK (
    type = ANY (
      ARRAY['story'::text, 'moment'::text, 'question'::text, 'experience'::text]
    )
  ),
  CONSTRAINT circle_content_visibility_check CHECK (
    visibility = ANY (ARRAY['circle_only'::text, 'circle_plus_unmask'::text])
  ),
  CONSTRAINT circle_content_status_check CHECK (
    status = ANY (
      ARRAY['draft'::text, 'published'::text, 'hidden'::text, 'removed'::text, 'expired'::text]
    )
  ),
  CONSTRAINT circle_content_story_expiry CHECK (
  type <> 'story' OR expires_at IS NOT NULL OR status <> 'published')
);

CREATE INDEX IF NOT EXISTS circle_content_circle_type_status_created_idx
  ON public.circle_content (circle_id, type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS circle_content_activity_type_status_idx
  ON public.circle_content (activity_id, type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS circle_content_story_expires_idx
  ON public.circle_content (expires_at)
  WHERE type = 'story' AND status = 'published';

CREATE TABLE IF NOT EXISTS public.circle_content_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES public.circle_content (id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  media_type text NOT NULL DEFAULT 'image',
  width integer,
  height integer,
  duration_ms integer,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_content_media_type_check CHECK (
    media_type = ANY (ARRAY['image'::text, 'video'::text, 'audio'::text])
  )
);

CREATE INDEX IF NOT EXISTS circle_content_media_content_idx
  ON public.circle_content_media (content_id, sort_order);

CREATE TABLE IF NOT EXISTS public.circle_content_reactions (
  content_id uuid NOT NULL REFERENCES public.circle_content (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  reaction_type text NOT NULL DEFAULT 'like',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_id, user_id, reaction_type)
);

CREATE TABLE IF NOT EXISTS public.circle_content_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES public.circle_content (id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_content_replies_status_check CHECK (
    status = ANY (ARRAY['published'::text, 'hidden'::text, 'removed'::text])
  )
);

CREATE INDEX IF NOT EXISTS circle_content_replies_content_idx
  ON public.circle_content_replies (content_id, created_at);

CREATE TABLE IF NOT EXISTS public.circle_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.circle_activities (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  checkin_date date NOT NULL DEFAULT (timezone('utc', now()))::date,
  status text NOT NULL DEFAULT 'completed',
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_checkins_status_check CHECK (
    status = ANY (ARRAY['completed'::text, 'skipped'::text])
  ),
  UNIQUE (activity_id, user_id, checkin_date)
);

CREATE INDEX IF NOT EXISTS circle_checkins_activity_user_date_idx
  ON public.circle_checkins (activity_id, user_id, checkin_date DESC);

CREATE TABLE IF NOT EXISTS public.circle_featured_activities (
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.circle_activities (id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  featured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (circle_id, activity_id)
);

CREATE INDEX IF NOT EXISTS circle_featured_activities_circle_sort_idx
  ON public.circle_featured_activities (circle_id, sort_order);

CREATE TABLE IF NOT EXISTS public.circle_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  content_id uuid REFERENCES public.circle_content (id) ON DELETE SET NULL,
  reporter_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circle_reports_status_check CHECK (
    status = ANY (ARRAY['open'::text, 'reviewing'::text, 'resolved'::text, 'dismissed'::text])
  )
);

CREATE TABLE IF NOT EXISTS public.circle_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES public.circles (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS circle_notifications_user_read_created_idx
  ON public.circle_notifications (user_id, read_at, created_at DESC);

-- Link journey-migration circle programs to circles (NOT VALID allows pre-existing orphan ids)
ALTER TABLE public.circle_journeys
  DROP CONSTRAINT IF EXISTS circle_journeys_circle_fk;
ALTER TABLE public.circle_journeys
  ADD CONSTRAINT circle_journeys_circle_fk
  FOREIGN KEY (circle_id) REFERENCES public.circles (id) ON DELETE CASCADE NOT VALID;

ALTER TABLE public.circle_routines
  DROP CONSTRAINT IF EXISTS circle_routines_circle_fk;
ALTER TABLE public.circle_routines
  ADD CONSTRAINT circle_routines_circle_fk
  FOREIGN KEY (circle_id) REFERENCES public.circles (id) ON DELETE CASCADE NOT VALID;

-- Storage bucket (private; signed URLs / policies in companion migration)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'circle-media',
  'circle-media',
  false,
  52428800,
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/quicktime', 'video/webm'
  ]
)
ON CONFLICT (id) DO NOTHING;