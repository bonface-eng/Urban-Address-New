-- =============================================================================
-- ROLLBACK: Restore the 9 Deleted Held Bills from Backup Tables (WRITTEN, NOT RUN)
-- File: supabase/maintenance/20261219000102_rollback_selected_held_bills.sql
--
-- Safe to re-run (uses ON CONFLICT DO NOTHING so existing rows are untouched).
-- Run inside the Supabase SQL Editor as the project owner (postgres) ONLY if
-- you need to restore the 9 bills deleted by 20261219000101.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_restored_orders integer := 0;
  v_restored_items integer := 0;
  v_restored_jobs integer := 0;
  v_restored_uhb integer := 0;
BEGIN
  IF to_regclass('public._backup_deleted_held_bills_20261219_orders') IS NULL THEN
    RAISE EXCEPTION 'Backup table public._backup_deleted_held_bills_20261219_orders does not exist.';
  END IF;

  INSERT INTO public.orders
  SELECT * FROM public._backup_deleted_held_bills_20261219_orders
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_restored_orders = ROW_COUNT;

  IF to_regclass('public._backup_deleted_held_bills_20261219_order_items') IS NOT NULL
     AND to_regclass('public.order_items') IS NOT NULL THEN
    INSERT INTO public.order_items
    SELECT * FROM public._backup_deleted_held_bills_20261219_order_items
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_restored_items = ROW_COUNT;
  END IF;

  IF to_regclass('public._backup_deleted_held_bills_20261219_carwash_jobs') IS NOT NULL
     AND to_regclass('public.carwash_jobs') IS NOT NULL THEN
    INSERT INTO public.carwash_jobs
    SELECT * FROM public._backup_deleted_held_bills_20261219_carwash_jobs
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_restored_jobs = ROW_COUNT;
  END IF;

  IF to_regclass('public._backup_deleted_held_bills_20261219_user_held_bills') IS NOT NULL
     AND to_regclass('public.user_held_bills') IS NOT NULL THEN
    INSERT INTO public.user_held_bills
    SELECT * FROM public._backup_deleted_held_bills_20261219_user_held_bills
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_restored_uhb = ROW_COUNT;
  END IF;

  RAISE NOTICE 'RESTORED: orders=%, order_items=%, carwash_jobs=%, user_held_bills=%',
    v_restored_orders, v_restored_items, v_restored_jobs, v_restored_uhb;
END $$;

COMMIT;
