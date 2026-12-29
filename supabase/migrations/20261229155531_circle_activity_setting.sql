ALTER TABLE public.circle_settings
  ADD COLUMN IF NOT EXISTS activities_enabled boolean NOT NULL DEFAULT true;
