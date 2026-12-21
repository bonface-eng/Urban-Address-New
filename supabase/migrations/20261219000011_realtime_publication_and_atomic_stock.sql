-- =============================================================================
-- PROPOSED MIGRATION (DO NOT RUN AUTOMATICALLY — REVIEW & RUN AFTER BACKUP)
-- File: supabase/migrations/20261219000011_realtime_publication_and_atomic_stock.sql
--
-- Purpose:
--   1. Add live operational tables to `supabase_realtime` publication so open
--      POS, Inventory, Dashboard, Sales, Commissions, Staff, and Roles views
--      sync within ~1 second via Supabase Realtime (under existing RLS).
--   2. Set REPLICA IDENTITY FULL only on tables where UPDATE/DELETE payloads
--      need previous row values.
--   3. Create atomic `public.adjust_inventory_stock(p_product_id, p_delta,
--      p_reason, p_actor_email)` RPC so concurrent stock adjustments never lose
--      updates or drop below zero.
--
-- Safety:
--   - Additive and idempotent. Never drops, truncates, or modifies existing rows.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'inventory',
      'carwash_services',
      'orders',
      'order_items',
      'carwash_jobs',
      'carwash_commission_ledger',
      'inventory_stock_change',
      'petty_cash',
      'branches',
      'profiles',
      'role_permissions'
    ] LOOP
      IF EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = tbl AND c.relkind = 'r'
      ) AND NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;

-- REPLICA IDENTITY FULL only where DELETE/UPDATE old values are needed cleanly
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['inventory', 'carwash_services', 'orders', 'profiles'] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = tbl AND c.relkind = 'r'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);
    END IF;
  END LOOP;
END $$;

-- Atomic concurrent-safe stock adjustment RPC
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_product_id text,
  p_delta numeric,
  p_reason text,
  p_actor_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_old_stock numeric;
  v_new_stock numeric;
  v_unit text;
  v_name text;
BEGIN
  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'INVALID_DELTA';
  END IF;
  IF p_delta < 0 AND NULLIF(btrim(coalesce(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'REASON_REQUIRED';
  END IF;

  -- Lock row for this transaction to prevent race conditions under concurrent updates
  SELECT stock_level, upper(coalesce(unit, '')), name
    INTO v_old_stock, v_unit, v_name
  FROM public.inventory
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PRODUCT_NOT_FOUND';
  END IF;
  IF v_unit = 'CARWASH' THEN
    RAISE EXCEPTION 'SERVICE_HAS_NO_STOCK';
  END IF;

  v_old_stock := coalesce(v_old_stock, 0);
  v_new_stock := round((v_old_stock + p_delta)::numeric, 2);

  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'STOCK_BELOW_ZERO:%', v_old_stock;
  END IF;

  UPDATE public.inventory
  SET stock_level = v_new_stock,
      updated_at = now(),
      updated_at_ms = (extract(epoch from now()) * 1000)::bigint,
      updated_by = coalesce(p_actor_email, updated_by)
  WHERE id = p_product_id;

  -- Record movement inside the same atomic transaction
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inventory_stock_change' AND column_name = 'reason'
  ) THEN
    INSERT INTO public.inventory_stock_change (product_id, old_stock, new_stock, delta, reason, changed_by)
    VALUES (p_product_id, v_old_stock, v_new_stock, p_delta, coalesce(NULLIF(btrim(p_reason), ''), 'Adjustment'), coalesce(p_actor_email, 'system'));
  ELSE
    INSERT INTO public.inventory_stock_change (product_id, old_stock, new_stock, changed_by)
    VALUES (p_product_id, v_old_stock, v_new_stock, coalesce(p_actor_email, 'system'));
  END IF;

  RETURN jsonb_build_object(
    'id', p_product_id,
    'name', v_name,
    'old_stock', v_old_stock,
    'new_stock', v_new_stock,
    'delta', p_delta
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(text, numeric, text, text) TO authenticated;

COMMIT;
