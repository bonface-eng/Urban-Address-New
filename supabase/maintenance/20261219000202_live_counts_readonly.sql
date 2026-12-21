-- =============================================================================
-- READ-ONLY LIVE COUNTS (ZERO WRITES, ZERO PII — EXACT VERIFIED COLUMNS ONLY)
-- Single SELECT returning JSON summary of profiles, role_permissions, and held bills.
-- =============================================================================

SELECT jsonb_pretty(
  jsonb_build_object(
    'profile_combinations', (
      SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(role, '(null)') AS role,
          coalesce(is_super_admin, false) AS is_super_admin,
          coalesce(assigned_units, ARRAY[]::text[]) AS assigned_units,
          coalesce(status, '(null)') AS status,
          coalesce(approval_status, '(null)') AS approval_status,
          coalesce(disabled, false) AS disabled,
          count(*) AS count
        FROM public.profiles
        GROUP BY 1, 2, 3, 4, 5, 6
        ORDER BY count(*) DESC, 1
      ) t
    ),
    'role_permissions_counts', (
      SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
      FROM (
        SELECT
          role,
          count(*) AS total_features,
          count(*) FILTER (WHERE allowed) AS allowed_features
        FROM public.role_permissions
        GROUP BY role
        ORDER BY role
      ) t
    ),
    'held_orders_summary', (
      SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(type, '(null)') AS order_type,
          coalesce(status, '(null)') AS status,
          coalesce(payment_status, '(null)') AS payment_status,
          coalesce(inventory_synced, false) AS inventory_synced,
          count(*) AS count
        FROM public.orders
        WHERE upper(coalesce(status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
        GROUP BY 1, 2, 3, 4
        ORDER BY count(*) DESC
      ) t
    ),
    'matching_9_held_bills_check', (
      SELECT coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
      FROM (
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
        )
        SELECT
          tg.seq,
          tg.id_prefix,
          tg.expected_plate,
          o.id AS order_id,
          o.plate_number,
          o.total,
          o.status,
          o.payment_status,
          coalesce(o.inventory_synced, false) AS inventory_synced,
          (SELECT count(*) FROM public.order_items oi WHERE oi.order_id = o.id) AS order_items_rows,
          (SELECT count(*) FROM public.carwash_jobs cj WHERE cj.order_id = o.id) AS carwash_jobs_rows,
          (SELECT count(*) FROM public.carwash_commission_ledger cl WHERE cl.ticket_id = o.id) AS commission_rows,
          (SELECT count(*) FROM public.user_held_bills uhb WHERE uhb.id = o.id) AS user_held_bills_rows
        FROM targets tg
        LEFT JOIN public.orders o ON lower(o.id) LIKE tg.id_prefix || '%'
        ORDER BY tg.seq
      ) t
    )
  )
) AS live_counts;
