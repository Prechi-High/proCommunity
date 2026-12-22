-- Social journey refs on questions (when community tables exist)

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'unmask_questions'
  ) THEN
    ALTER TABLE public.unmask_questions
      ADD COLUMN IF NOT EXISTS journey_id uuid REFERENCES public.journeys (id);
    CREATE INDEX IF NOT EXISTS unmask_questions_journey_id_idx
      ON public.unmask_questions (journey_id)
      WHERE journey_id IS NOT NULL;
  END IF;
END $$;