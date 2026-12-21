-- =============================================================================
-- 100% CRASH-PROOF READ-ONLY SCHEMA SNAPSHOT (NO DIRECT public.* REFERENCES)
-- Single SELECT query — works even if tables or columns are missing!
-- Zero writes, zero PII (only table names, column names, function names,
-- policies, constraints, and realtime publication table names).
-- =============================================================================

SELECT jsonb_pretty(
  jsonb_build_object(
    'tables_and_rls', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'table', c.relname,
        'rls_enabled', c.relrowsecurity,
        'rls_forced', c.relforcerowsecurity
      ) ORDER BY c.relname), '[]'::jsonb)
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
    ),
    'key_table_columns', (
      SELECT coalesce(jsonb_object_agg(tbl, cols), '{}'::jsonb)
      FROM (
        SELECT
          table_name AS tbl,
          jsonb_agg(column_name || ':' || data_type ORDER BY ordinal_position) AS cols
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name IN (
            'profiles', 'orders', 'order_items', 'carwash_jobs',
            'carwash_commission_ledger', 'carwash_services', 'inventory',
            'user_held_bills', 'role_permissions', 'audit_logs',
            'admin_action_log', 'stock_movements'
          )
        GROUP BY table_name
      ) s
    ),
    'functions', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', p.proname,
        'args', pg_get_function_identity_arguments(p.oid),
        'security_definer', p.prosecdef
      ) ORDER BY p.proname), '[]'::jsonb)
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname IN (
          'clear_held_bill', 'uax_clear_held_bill', 'update_held_bill',
          'uax_update_held_bill', 'adjust_inventory_stock', 'app_has_permission',
          'is_admin', 'is_staff', 'has_unit_access'
        )
    ),
    'orders_foreign_keys', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'constraint', con.conname,
        'child_table', src_ns.nspname || '.' || src.relname,
        'child_col', src_att.attname,
        'on_delete', CASE con.confdeltype
          WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT'
          WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT'
        END
      ) ORDER BY src.relname, con.conname), '[]'::jsonb)
      FROM pg_constraint con
      JOIN pg_class dst ON dst.oid = con.confrelid
      JOIN pg_namespace dst_ns ON dst_ns.oid = dst.relnamespace
      JOIN pg_class src ON src.oid = con.conrelid
      JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
      JOIN pg_attribute src_att ON src_att.attrelid = con.conrelid AND src_att.attnum = ANY (con.conkey)
      WHERE con.contype = 'f' AND dst_ns.nspname = 'public' AND dst.relname = 'orders'
    ),
    'policies', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'table', tablename,
        'policy', policyname,
        'cmd', cmd,
        'roles', roles,
        'using', qual,
        'with_check', with_check
      ) ORDER BY tablename, cmd, policyname), '[]'::jsonb)
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename IN ('orders', 'order_items', 'carwash_jobs', 'carwash_commission_ledger', 'role_permissions', 'profiles')
    ),
    'realtime_tables', (
      SELECT coalesce(jsonb_agg(tablename ORDER BY tablename), '[]'::jsonb)
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
    )
  )
) AS schema_snapshot;
