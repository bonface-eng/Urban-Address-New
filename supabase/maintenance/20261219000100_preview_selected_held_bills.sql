-- =============================================================================
-- READ-ONLY PREVIEW: Trace the 9 Selected Held Bills (NO WRITES)
-- File: supabase/maintenance/20261219000100_preview_selected_held_bills.sql
--
-- INSTRUCTIONS:
--   1. Run this ENTIRE file in the Supabase SQL Editor (read-only).
--   2. Export EVERY result tab (especially the match details) as CSV BEFORE
--      running any deletion script.
--   3. STOP and inspect if ANY of the 9 bills has:
--        - match_count <> 1 (0 or > 1)
--        - is_held_unpaid = false
--        - has_payment_or_receipt = true
--        - commission_rows > 0
--        - inventory_synced = true
--   4. All target times were given in Africa/Nairobi (UTC+3, no DST) and are
--      converted explicitly to UTC with a +/- 60 second tolerance.
-- =============================================================================

-- 1. Live foreign keys referencing public.orders (proves exact child tables)
SELECT
  con.conname AS constraint_name,
  src_ns.nspname || '.' || src.relname AS child_table,
  src_att.attname AS child_column,
  CASE con.confdeltype
    WHEN 'a' THEN 'NO ACTION'
    WHEN 'r' THEN 'RESTRICT'
    WHEN 'c' THEN 'CASCADE'
    WHEN 'n' THEN 'SET NULL'
    WHEN 'd' THEN 'SET DEFAULT'
  END AS on_delete_rule
FROM pg_constraint con
JOIN pg_class dst ON dst.oid = con.confrelid
JOIN pg_namespace dst_ns ON dst_ns.oid = dst.relnamespace
JOIN pg_class src ON src.oid = con.conrelid
JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
JOIN pg_attribute src_att ON src_att.attrelid = con.conrelid AND src_att.attnum = ANY (con.conkey)
WHERE con.contype = 'f'
  AND dst_ns.nspname = 'public'
  AND dst.relname = 'orders'
ORDER BY child_table, constraint_name;

-- 2. Presence check for known related tables
SELECT
  t AS table_name,
  (to_regclass('public.' || t) IS NOT NULL) AS exists_in_public
FROM unnest(ARRAY[
  'orders',
  'order_items',
  'carwash_jobs',
  'carwash_commission_ledger',
  'user_held_bills',
  'stock_movements',
  'refund_requests',
  'stock_adjustment_requests',
  'telegram_sale_notifications',
  'audit_logs',
  'admin_action_log'
]) AS t;

-- 3. Strict exact match for all 9 target held bills
WITH targets (seq, expected_plate, id_prefix, nairobi_text, target_utc, expected_items, expected_attendant, expected_total) AS (
  VALUES
    (1, 'KCW281U', '536f40f9', '10/12/2026 11:39:33 EAT', timestamptz '2026-12-10 08:39:33+00', 1, 'charles njami',   200::numeric),
    (2, 'KCW281U', 'cc516996', '10/12/2026 11:39:03 EAT', timestamptz '2026-12-10 08:39:03+00', 1, 'charles njami',   200::numeric),
    (3, 'KCW281U', '13e691ff', '10/12/2026 11:38:46 EAT', timestamptz '2026-12-10 08:38:46+00', 1, 'charles njami',   200::numeric),
    (4, 'KDM441G', 'c22ef8df', '10/12/2026 11:38:19 EAT', timestamptz '2026-12-10 08:38:19+00', 1, 'james njoroge',   200::numeric),
    (5, 'KCD204P', 'f81be228', '10/12/2026 10:45:28 EAT', timestamptz '2026-12-10 07:45:28+00', 1, 'charles njami',   300::numeric),
    (6, 'KAK509X', '41d88720', '10/12/2026 10:44:28 EAT', timestamptz '2026-12-10 07:44:28+00', 1, 'isaack kiama',    300::numeric),
    (7, 'KEA528A', 'd2b84686', '10/12/2026 10:41:29 EAT', timestamptz '2026-12-10 07:41:29+00', 1, 'trevor knoxwell', 300::numeric),
    (8, 'KCF252Z', 'ba667e7c', '10/12/2026 10:14:00 EAT', timestamptz '2026-12-10 07:14:00+00', 1, 'dennis kimani',   300::numeric),
    (9, 'KCB310P', '47e76379', '28/11/2026 12:04:50 EAT', timestamptz '2026-11-28 09:04:50+00', 1, NULL,              300::numeric)
),
matched AS (
  SELECT
    t.seq,
    t.id_prefix,
    t.expected_plate,
    t.nairobi_text,
    t.target_utc,
    t.expected_attendant,
    t.expected_total,
    o.id AS order_id,
    o.type AS order_type,
    o.status,
    o.payment_status,
    o.payment_ref,
    o.payment_receipt,
    o.paid_at,
    o.inventory_synced,
    o.total,
    o.plate_number,
    o.attendant_name,
    CASE WHEN jsonb_typeof(o.items) = 'array' THEN jsonb_array_length(o.items) ELSE 0 END AS items_count,
    o.created_at,
    CASE WHEN o.timestamp_ms IS NOT NULL THEN to_timestamp(o.timestamp_ms / 1000.0) END AS timestamp_ms_utc,
    (
      upper(coalesce(o.status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
      AND upper(coalesce(o.payment_status, '')) IS DISTINCT FROM 'PAID'
    ) AS is_held_unpaid,
    (
      o.paid_at IS NOT NULL
      OR NULLIF(btrim(coalesce(o.payment_ref, '')), '') IS NOT NULL
      OR NULLIF(btrim(coalesce(o.payment_receipt, '')), '') IS NOT NULL
      OR upper(coalesce(o.payment_status, '')) = 'PAID'
    ) AS has_payment_or_receipt,
    count(o.id) OVER (PARTITION BY t.seq) AS match_count
  FROM targets t
  LEFT JOIN public.orders o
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
SELECT
  m.seq,
  m.match_count,
  CASE
    WHEN m.match_count = 1 AND m.is_held_unpaid AND NOT m.has_payment_or_receipt AND NOT coalesce(m.inventory_synced, false) THEN 'OK_TO_REVIEW'
    WHEN m.match_count = 0 THEN 'STOP_NO_MATCH'
    WHEN m.match_count > 1 THEN 'STOP_MULTIPLE_MATCHES'
    ELSE 'STOP_BLOCKED_FLAG'
  END AS check_result,
  m.id_prefix,
  m.order_id,
  m.expected_plate,
  m.plate_number AS actual_plate,
  m.nairobi_text,
  m.created_at AS actual_created_at_utc,
  m.timestamp_ms_utc,
  m.items_count,
  m.expected_attendant,
  m.attendant_name AS actual_attendant,
  m.expected_total,
  m.total AS actual_total,
  m.order_type,
  m.status,
  m.payment_status,
  m.has_payment_or_receipt,
  coalesce(m.inventory_synced, false) AS inventory_synced,
  CASE WHEN m.order_id IS NULL THEN 0 ELSE (SELECT count(*) FROM public.order_items oi WHERE oi.order_id = m.order_id) END AS order_items_rows,
  CASE WHEN m.order_id IS NULL THEN 0 ELSE (SELECT count(*) FROM public.carwash_jobs cj WHERE cj.order_id = m.order_id) END AS carwash_jobs_rows,
  CASE WHEN m.order_id IS NULL THEN 0 ELSE (SELECT count(*) FROM public.carwash_commission_ledger cl WHERE cl.ticket_id = m.order_id) END AS commission_ledger_rows,
  CASE WHEN m.order_id IS NULL THEN 0 ELSE (SELECT count(*) FROM public.user_held_bills uhb WHERE uhb.id = m.order_id) END AS user_held_bills_rows
FROM matched m
ORDER BY m.seq, m.order_id;

-- 4. Diagnostic fallback ONLY for any prefix that did NOT match under strict rules
--    (Helps explain why — e.g. already paid, different total, or time drift. Does NOT widen deletion!)
WITH target_prefixes (seq, id_prefix) AS (
  VALUES
    (1, '536f40f9'), (2, 'cc516996'), (3, '13e691ff'),
    (4, 'c22ef8df'), (5, 'f81be228'), (6, '41d88720'),
    (7, 'd2b84686'), (8, 'ba667e7c'), (9, '47e76379')
)
SELECT
  tp.seq,
  tp.id_prefix,
  o.id AS order_id,
  o.plate_number,
  o.total,
  o.status,
  o.payment_status,
  o.attendant_name,
  o.created_at,
  CASE WHEN o.timestamp_ms IS NOT NULL THEN to_timestamp(o.timestamp_ms / 1000.0) END AS timestamp_ms_utc,
  o.inventory_synced,
  o.payment_ref,
  o.payment_receipt
FROM target_prefixes tp
LEFT JOIN public.orders o ON lower(o.id::text) LIKE tp.id_prefix || '%'
ORDER BY tp.seq;

-- 5. Baseline total held-bill count BEFORE cleanup (save this number!)
SELECT
  count(*) FILTER (WHERE upper(coalesce(status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')) AS baseline_held_orders_count,
  count(*) FILTER (WHERE upper(coalesce(status, '')) = 'PAID') AS baseline_paid_orders_count,
  count(*) AS baseline_total_orders_count
FROM public.orders;
