-- The routine-session edge function ends routines with status 'completed' from any
-- open state and reactivates completed ones on "extend". It ignores update errors,
-- so rejecting those transitions made the buttons silently do nothing.
CREATE OR REPLACE FUNCTION public.guard_routine_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'Routine ownership cannot change';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'draft' AND NEW.status IN ('active', 'completed', 'stopped'))
    OR (OLD.status = 'active' AND NEW.status IN ('paused', 'completed', 'stopped'))
    OR (OLD.status = 'paused' AND NEW.status IN ('active', 'completed', 'stopped'))
    OR (OLD.status IN ('completed', 'stopped') AND NEW.status = 'archived')
    OR (OLD.status = 'completed' AND NEW.status = 'active' AND NEW.planned_end_at IS DISTINCT FROM OLD.planned_end_at)
  ) THEN
    RAISE EXCEPTION 'A % routine cannot become %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$;
