-- Product Identity v2 — shelf depletion + variant merge helpers (routine scope)

ALTER TABLE public.product_containers
  ADD COLUMN IF NOT EXISTS daily_usage_amount numeric,
  ADD COLUMN IF NOT EXISTS estimated_finish_at timestamptz;

COMMENT ON COLUMN public.product_containers.daily_usage_amount IS
  'User-provided or learned daily consumption in variant size units (ml, g, etc.).';
COMMENT ON COLUMN public.product_containers.estimated_finish_at IS
  'Projected empty date from remaining_percent, variant size, and daily_usage_amount.';

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS origin text DEFAULT 'official',
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES auth.users (id),
  ADD COLUMN IF NOT EXISTS merged_into_id uuid REFERENCES public.products (id),
  ADD COLUMN IF NOT EXISTS lifecycle_status text DEFAULT 'verified';

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_lifecycle_status_check;

ALTER TABLE public.products
  ADD CONSTRAINT products_lifecycle_status_check
  CHECK (
    lifecycle_status IS NULL
    OR lifecycle_status = ANY (
      ARRAY['pending'::text, 'verified'::text, 'merged'::text, 'rejected'::text]
    )
  );

CREATE OR REPLACE FUNCTION public.normalize_size_unit(p_unit text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE lower(trim(replace(coalesce(p_unit, ''), ' ', '')))
    WHEN 'milliliter' THEN 'ml'
    WHEN 'milliliters' THEN 'ml'
    WHEN 'liter' THEN 'l'
    WHEN 'litre' THEN 'l'
    WHEN 'liters' THEN 'l'
    WHEN 'litres' THEN 'l'
    WHEN 'gram' THEN 'g'
    WHEN 'grams' THEN 'g'
    WHEN 'kilogram' THEN 'kg'
    WHEN 'kilograms' THEN 'kg'
    WHEN 'ounce' THEN 'oz'
    WHEN 'ounces' THEN 'oz'
    WHEN 'floz' THEN 'fl oz'
    WHEN 'fluidounce' THEN 'fl oz'
    WHEN 'fluidounces' THEN 'fl oz'
    ELSE lower(trim(coalesce(p_unit, '')))
  END;
$$;

CREATE OR REPLACE FUNCTION public.variant_size_in_base_units(
  p_value numeric,
  p_unit text
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  u text := public.normalize_size_unit(p_unit);
BEGIN
  IF p_value IS NULL OR p_value <= 0 OR u = '' THEN
    RETURN NULL;
  END IF;
  IF u IN ('ml', 'g', 'oz') THEN
    RETURN p_value;
  END IF;
  IF u = 'l' THEN
    RETURN p_value * 1000;
  END IF;
  IF u = 'cl' THEN
    RETURN p_value * 10;
  END IF;
  IF u = 'kg' THEN
    RETURN p_value * 1000;
  END IF;
  IF u IN ('lb', 'lbs') THEN
    RETURN p_value * 453.592;
  END IF;
  IF u IN ('fl oz', 'floz') THEN
    RETURN p_value * 29.5735;
  END IF;
  RETURN p_value;
END;
$$;

CREATE OR REPLACE FUNCTION public.learn_container_daily_usage(p_container_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_size numeric;
  v_unit text;
  v_base_size numeric;
  v_total_percent numeric := 0;
  v_days numeric := 0;
  v_first timestamptz;
  v_last timestamptz;
BEGIN
  SELECT pv.size_value, pv.size_unit
  INTO v_size, v_unit
  FROM public.product_containers pc
  JOIN public.shelf_items si ON si.id = pc.shelf_item_id
  JOIN public.product_variants pv ON pv.id = si.variant_id
  WHERE pc.id = p_container_id;

  v_base_size := public.variant_size_in_base_units(v_size, v_unit);
  IF v_base_size IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT
    coalesce(sum(abs(rqe.percent_before - rqe.percent_after)), 0),
    min(rqe.occurred_at),
    max(rqe.occurred_at)
  INTO v_total_percent, v_first, v_last
  FROM public.routine_quantity_events rqe
  WHERE rqe.container_id = p_container_id
    AND rqe.occurred_at >= now() - interval '30 days'
    AND rqe.reason IN ('usage', 'manual_correction');

  IF v_total_percent <= 0 OR v_first IS NULL OR v_last IS NULL THEN
    RETURN NULL;
  END IF;

  v_days := greatest(
    1,
    extract(epoch FROM (v_last - v_first)) / 86400.0
  );

  RETURN (v_base_size * (v_total_percent / 100.0)) / v_days;
END;
$$;

CREATE OR REPLACE FUNCTION public.recompute_container_finish_date(p_container_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining numeric;
  v_daily numeric;
  v_size numeric;
  v_unit text;
  v_base_size numeric;
  v_remaining_amount numeric;
  v_days numeric;
  v_finish timestamptz;
BEGIN
  SELECT
    pc.remaining_percent,
    pc.daily_usage_amount,
    pv.size_value,
    pv.size_unit
  INTO v_remaining, v_daily, v_size, v_unit
  FROM public.product_containers pc
  JOIN public.shelf_items si ON si.id = pc.shelf_item_id
  JOIN public.product_variants pv ON pv.id = si.variant_id
  WHERE pc.id = p_container_id;

  IF v_remaining IS NULL OR v_remaining <= 0 THEN
    UPDATE public.product_containers
    SET estimated_finish_at = now(), updated_at = now()
    WHERE id = p_container_id;
    RETURN now();
  END IF;

  IF v_daily IS NULL OR v_daily <= 0 THEN
    v_daily := public.learn_container_daily_usage(p_container_id);
    IF v_daily IS NOT NULL AND v_daily > 0 THEN
      UPDATE public.product_containers
      SET daily_usage_amount = v_daily, updated_at = now()
      WHERE id = p_container_id AND (daily_usage_amount IS NULL OR daily_usage_amount <= 0);
    END IF;
  END IF;

  v_base_size := public.variant_size_in_base_units(v_size, v_unit);
  IF v_base_size IS NULL OR v_daily IS NULL OR v_daily <= 0 THEN
    UPDATE public.product_containers
    SET estimated_finish_at = NULL, updated_at = now()
    WHERE id = p_container_id;
    RETURN NULL;
  END IF;

  -- daily_usage_amount is stored in the same unit family as size_value
  v_remaining_amount := v_size * (v_remaining / 100.0);
  v_days := v_remaining_amount / v_daily;
  v_finish := now() + (greatest(0, v_days) * interval '1 day');

  UPDATE public.product_containers
  SET estimated_finish_at = v_finish, updated_at = now()
  WHERE id = p_container_id;

  RETURN v_finish;
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_recompute_finish_date(p_container_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.product_jobs (
    job_key,
    job_type,
    status,
    priority,
    input_hash,
    input_payload,
    next_run_at
  )
  VALUES (
    'recompute_finish_date:' || p_container_id::text,
    'recompute_finish_date',
    'queued',
    20,
    p_container_id::text,
    jsonb_build_object('container_id', p_container_id),
    now()
  )
  ON CONFLICT (job_key) DO UPDATE
  SET
    status = 'queued',
    next_run_at = now(),
    updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.migrate_variant_references(
  p_from_variant_id uuid,
  p_to_variant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shelf_merged integer := 0;
  v_shelf_repointed integer := 0;
  v_routine_repointed integer := 0;
  v_rec record;
  v_existing uuid;
BEGIN
  IF p_from_variant_id IS NULL OR p_to_variant_id IS NULL OR p_from_variant_id = p_to_variant_id THEN
    RETURN jsonb_build_object('error', 'invalid_variant_ids');
  END IF;

  FOR v_rec IN
    SELECT id, user_id
    FROM public.shelf_items
    WHERE variant_id = p_from_variant_id AND status = 'active'
  LOOP
    SELECT id INTO v_existing
    FROM public.shelf_items
    WHERE user_id = v_rec.user_id
      AND variant_id = p_to_variant_id
      AND status = 'active'
    LIMIT 1;

    IF v_existing IS NOT NULL THEN
      UPDATE public.routine_products
      SET shelf_item_id = v_existing, variant_id = p_to_variant_id, updated_at = now()
      WHERE shelf_item_id = v_rec.id AND status IN ('planned', 'active');

      UPDATE public.product_containers
      SET shelf_item_id = v_existing, updated_at = now()
      WHERE shelf_item_id = v_rec.id;

      UPDATE public.shelf_items
      SET status = 'archived', updated_at = now()
      WHERE id = v_rec.id;

      v_shelf_merged := v_shelf_merged + 1;
    ELSE
      UPDATE public.shelf_items
      SET variant_id = p_to_variant_id, updated_at = now()
      WHERE id = v_rec.id;

      v_shelf_repointed := v_shelf_repointed + 1;
    END IF;
  END LOOP;

  UPDATE public.routine_products rp
  SET variant_id = p_to_variant_id, updated_at = now()
  WHERE rp.variant_id = p_from_variant_id
    AND rp.status IN ('planned', 'active')
    AND NOT EXISTS (
      SELECT 1
      FROM public.routine_products x
      WHERE x.routine_id = rp.routine_id
        AND x.variant_id = p_to_variant_id
        AND x.status IN ('planned', 'active')
        AND x.id <> rp.id
    );

  GET DIAGNOSTICS v_routine_repointed = ROW_COUNT;

  UPDATE public.product_variants
  SET variant_status = 'merged',
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('merged_into_variant_id', p_to_variant_id),
      updated_at = now()
  WHERE id = p_from_variant_id;

  RETURN jsonb_build_object(
    'shelf_merged', v_shelf_merged,
    'shelf_repointed', v_shelf_repointed,
    'routine_products_updated', v_routine_repointed
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.recompute_container_finish_date(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_recompute_finish_date(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.migrate_variant_references(uuid, uuid) TO service_role;