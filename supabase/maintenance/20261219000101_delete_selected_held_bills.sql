-- =============================================================================
-- ONE-OFF CLEANUP: Delete EXACTLY the 9 Selected Held Bills (WRITTEN, NOT RUN)
-- File: supabase/maintenance/20261219000101_delete_selected_held_bills.sql
--
-- BEFORE RUNNING:
--   1. Run 20261219000100_preview_selected_held_bills.sql first.
--   2. Export its preview results as CSV and confirm ALL 9 rows show OK_TO_REVIEW.
--   3. Confirm a full Supabase backup exists.
--   4. Run in the Supabase SQL Editor as the project owner (postgres).
--      NOTE: Migration 20261211000029 revoked DELETE from anon/authenticated;
--      running as postgres in the SQL Editor succeeds while API clients stay blocked.
--
-- SAFETY:
--   - Runs inside a single transaction (BEGIN ... COMMIT). Any failed assertion
--     raises an exception and rolls EVERYTHING back automatically.
--   - Creates RLS-locked backup tables inside the SAME transaction first.
--   - NO TRUNCATE, NO DROP, NO CASCADE, NO unfiltered DELETE.
--   - Does NOT touch stock (if preview shows inventory_synced=true for any bill,
--     the guard below ABORTS and rolls back so stock can be reviewed separately).
-- =============================================================================

BEGIN;

-- 1. Build exact target list and validate EVERY invariant before any backup/delete
CREATE TEMP TABLE _target_held_bill_ids_20261219 (
  seq integer PRIMARY KEY,
  order_id text UNIQUE NOT NULL
) ON COMMIT DROP;

DO $$
DECLARE
  v_targets_matched integer := 0;
  v_bad_matches integer := 0;
  v_paid_or_synced integer := 0;
  v_commission_rows integer := 0;
BEGIN
  WITH targets (seq, expected_plate, id_prefix, target_utc, expected_total) AS (
    VALUES
      (1, 'KCW281U', '536f40f9', timestamptz '2026-12-10 08:39:33+00', 200::numeric),
      (2, 'KCW281U', 'cc516996', timestamptz '2026-12-10 08:39:03+00', 200::numeric),
      (3, 'KCW281U', '13e691ff', timestamptz '2026-12-10 08:38:46+00', 200::numeric),
      (4, 'KDM441G', 'c22ef8df', timestamptz '2026-12-10 08:38:19+00', 200::numeric),
      (5, 'KCD204P', 'f81be228', timestamptz '2026-12-10 07:45:28+00', 300::numeric),
      (6, 'KAK509X', '41d88720', timestamptz '2026-12-10 07:44:28+00', 300::numeric),
      (7, 'KEA528A', 'd2b84686', timestamptz '2026-12-10 07:41:29+00', 300::numeric),
      (8, 'KCF252Z', 'ba667e7c', timestamptz '2026-12-10 07:14:00+00', 300::numeric),
      (9, 'KCB310P', '47e76379', timestamptz '2026-11-28 09:04:50+00', 300::numeric)
  ),
  matches AS (
    SELECT t.seq, o.id AS order_id
    FROM targets t
    JOIN public.orders o
      ON lower(o.id::text) LIKE t.id_prefix || '%'
     AND regexp_replace(upper(coalesce(o.plate_number, '')), '\s+', '', 'g') = t.expected_plate
     AND o.total = t.expected_total
     AND (
       o.created_at BETWEEN (t.target_utc - interval '60 seconds') AND (t.target_utc + interval '60 seconds')
       OR (
         o.timestamp_ms IS NOT NULL
         AND to_timestamp(o.timestamp_ms / 1000.0) BETWEEN (t.target_utc - interval '60 seconds') AND (t.target_utc + interval '60 seconds')
       )
     )
     AND upper(coalesce(o.status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
     AND upper(coalesce(o.payment_status, '')) IS DISTINCT FROM 'PAID'
  )
  INSERT INTO pg_temp._target_held_bill_ids_20261219 (seq, order_id)
  SELECT seq, order_id FROM matches;

  SELECT count(*) INTO v_targets_matched FROM pg_temp._target_held_bill_ids_20261219;
  IF v_targets_matched <> 9 THEN
    RAISE EXCEPTION 'ABORT: Expected exactly 9 matched held bills, found %. Nothing was deleted.', v_targets_matched;
  END IF;

  SELECT count(*) INTO v_bad_matches
  FROM (
    SELECT seq FROM pg_temp._target_held_bill_ids_20261219 GROUP BY seq HAVING count(*) <> 1
  ) bad;
  IF v_bad_matches <> 0 THEN
    RAISE EXCEPTION 'ABORT: One or more target bills did not match uniquely (%). Nothing was deleted.', v_bad_matches;
  END IF;

  SELECT count(*) INTO v_paid_or_synced
  FROM public.orders o
  JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = o.id
  WHERE upper(coalesce(o.status, '')) NOT IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
     OR upper(coalesce(o.payment_status, '')) = 'PAID'
     OR o.paid_at IS NOT NULL
     OR NULLIF(btrim(coalesce(o.payment_ref, '')), '') IS NOT NULL
     OR NULLIF(btrim(coalesce(o.payment_receipt, '')), '') IS NOT NULL
     OR coalesce(o.inventory_synced, false) = true;

  IF v_paid_or_synced <> 0 THEN
    RAISE EXCEPTION 'ABORT: % matched row(s) show payment, receipt, or inventory_synced=true. Nothing was deleted.', v_paid_or_synced;
  END IF;

  IF to_regclass('public.carwash_commission_ledger') IS NOT NULL THEN
    EXECUTE $q$
      SELECT count(*)
      FROM public.carwash_commission_ledger cl
      JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = cl.ticket_id
    $q$ INTO v_commission_rows;

    IF v_commission_rows <> 0 THEN
      RAISE EXCEPTION 'ABORT: % commission ledger row(s) reference the selected bills. Nothing was deleted.', v_commission_rows;
    END IF;
  END IF;
END $$;

-- 2. BACKUP FIRST (inside the same transaction) + lock backup tables with RLS & zero policies
CREATE TABLE public._backup_deleted_held_bills_20261219_orders AS
SELECT o.*
FROM public.orders o
JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = o.id;
ALTER TABLE public._backup_deleted_held_bills_20261219_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._backup_deleted_held_bills_20261219_orders FROM anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.order_items') IS NOT NULL THEN
    EXECUTE $q$
      CREATE TABLE public._backup_deleted_held_bills_20261219_order_items AS
      SELECT oi.*
      FROM public.order_items oi
      JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = oi.order_id;
      ALTER TABLE public._backup_deleted_held_bills_20261219_order_items ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON public._backup_deleted_held_bills_20261219_order_items FROM anon, authenticated;
    $q$;
  END IF;

  IF to_regclass('public.carwash_jobs') IS NOT NULL THEN
    EXECUTE $q$
      CREATE TABLE public._backup_deleted_held_bills_20261219_carwash_jobs AS
      SELECT cj.*
      FROM public.carwash_jobs cj
      JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = cj.order_id;
      ALTER TABLE public._backup_deleted_held_bills_20261219_carwash_jobs ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON public._backup_deleted_held_bills_20261219_carwash_jobs FROM anon, authenticated;
    $q$;
  END IF;

  IF to_regclass('public.user_held_bills') IS NOT NULL THEN
    EXECUTE $q$
      CREATE TABLE public._backup_deleted_held_bills_20261219_user_held_bills AS
      SELECT uhb.*
      FROM public.user_held_bills uhb
      JOIN pg_temp._target_held_bill_ids_20261219 t ON t.order_id = uhb.id;
      ALTER TABLE public._backup_deleted_held_bills_20261219_user_held_bills ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON public._backup_deleted_held_bills_20261219_user_held_bills FROM anon, authenticated;
    $q$;
  END IF;
END $$;

-- 3. DELETE CHILD ROWS FIRST, THEN ORDERS (explicit matched IDs only, NO CASCADE)
DO $$
DECLARE
  v_bak_orders integer := 0;
  v_del_orders integer := 0;
  v_bak_items integer := 0;
  v_del_items integer := 0;
  v_bak_jobs integer := 0;
  v_del_jobs integer := 0;
  v_bak_uhb integer := 0;
  v_del_uhb integer := 0;
  v_ids text;
BEGIN
  IF to_regclass('public.order_items') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public._backup_deleted_held_bills_20261219_order_items' INTO v_bak_items;
    DELETE FROM public.order_items
    WHERE order_id IN (SELECT order_id FROM pg_temp._target_held_bill_ids_20261219);
    GET DIAGNOSTICS v_del_items = ROW_COUNT;
    IF v_del_items <> v_bak_items THEN
      RAISE EXCEPTION 'ABORT: order_items deleted (%) <> backed up (%). Rolling back.', v_del_items, v_bak_items;
    END IF;
  END IF;

  IF to_regclass('public.carwash_jobs') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public._backup_deleted_held_bills_20261219_carwash_jobs' INTO v_bak_jobs;
    DELETE FROM public.carwash_jobs
    WHERE order_id IN (SELECT order_id FROM pg_temp._target_held_bill_ids_20261219);
    GET DIAGNOSTICS v_del_jobs = ROW_COUNT;
    IF v_del_jobs <> v_bak_jobs THEN
      RAISE EXCEPTION 'ABORT: carwash_jobs deleted (%) <> backed up (%). Rolling back.', v_del_jobs, v_bak_jobs;
    END IF;
  END IF;

  IF to_regclass('public.user_held_bills') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public._backup_deleted_held_bills_20261219_user_held_bills' INTO v_bak_uhb;
    DELETE FROM public.user_held_bills
    WHERE id IN (SELECT order_id FROM pg_temp._target_held_bill_ids_20261219);
    GET DIAGNOSTICS v_del_uhb = ROW_COUNT;
    IF v_del_uhb <> v_bak_uhb THEN
      RAISE EXCEPTION 'ABORT: user_held_bills deleted (%) <> backed up (%). Rolling back.', v_del_uhb, v_bak_uhb;
    END IF;
  END IF;

  SELECT count(*) INTO v_bak_orders FROM public._backup_deleted_held_bills_20261219_orders;
  DELETE FROM public.orders
  WHERE id IN (SELECT order_id FROM pg_temp._target_held_bill_ids_20261219)
    AND upper(coalesce(status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
    AND upper(coalesce(payment_status, '')) IS DISTINCT FROM 'PAID';
  GET DIAGNOSTICS v_del_orders = ROW_COUNT;

  IF v_bak_orders <> 9 OR v_del_orders <> 9 THEN
    RAISE EXCEPTION 'ABORT: Expected backup=9 and deleted=9 orders (got backup=%, deleted=%). Rolling back.', v_bak_orders, v_del_orders;
  END IF;

  SELECT string_agg(order_id, ', ' ORDER BY seq) INTO v_ids
  FROM pg_temp._target_held_bill_ids_20261219;

  -- Audit note (best-effort based on whichever audit table exists)
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    INSERT INTO public.audit_logs (action, user_id, actor_id, actor_name, actor_type, details, severity, timestamp_ms)
    VALUES (
      'ADMIN_CLEANUP_HELD_BILLS',
      'OWNER_SQL',
      'OWNER_SQL',
      'Project Owner',
      'ADMIN_SQL',
      format('Admin cleanup of 9 selected held bills. orders=%s, order_items=%s, carwash_jobs=%s, user_held_bills=%s. IDs: %s',
        v_del_orders, v_del_items, v_del_jobs, v_del_uhb, v_ids),
      'WARNING',
      (extract(epoch FROM now()) * 1000)::bigint
    );
  END IF;

  IF to_regclass('public.admin_action_log') IS NOT NULL THEN
    INSERT INTO public.admin_action_log (actor_id, actor_email, action, target_type, target_id, snapshot)
    VALUES (
      'OWNER_SQL',
      'owner-sql-editor',
      'ADMIN_CLEANUP_HELD_BILLS',
      'orders',
      '9_selected_held_bills_20261219',
      jsonb_build_object(
        'reason', 'Admin cleanup of 9 selected held bills',
        'orders_deleted', v_del_orders,
        'order_items_deleted', v_del_items,
        'carwash_jobs_deleted', v_del_jobs,
        'user_held_bills_deleted', v_del_uhb,
        'order_ids', v_ids
      )
    );
  END IF;

  RAISE NOTICE 'SUCCESS: Backed up and deleted 9 orders (order_items=%, carwash_jobs=%, user_held_bills=%).',
    v_del_items, v_del_jobs, v_del_uhb;
END $$;

COMMIT;

-- After COMMIT, run 20261219000103_verify_after_delete_held_bills.sql to confirm.
