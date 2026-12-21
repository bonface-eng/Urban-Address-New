-- READ-ONLY PHASE 1 DATABASE DIAGNOSIS
-- Run the COMPLETE file in Supabase SQL Editor. Do not run a partial selection.
-- All statements below are SELECT queries. No database writes or schema changes.
-- Output contains table/function/policy metadata and aggregate counts only.

-- 1. Existing tables and row-level security settings.
SELECT
    c.relname AS table_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS rls_forced
FROM pg_catalog.pg_class AS c
JOIN pg_catalog.pg_namespace AS n
    ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'profiles', 'orders', 'order_items', 'carwash_jobs',
    'carwash_commission_ledger', 'carwash_services', 'inventory',
    'user_held_bills', 'role_permissions', 'audit_logs',
    'admin_action_log', 'stock_movements'
  )
ORDER BY c.relname;

-- 2. Existing application functions/RPCs.
-- pg_proc joins to pg_namespace through pronamespace.
SELECT
    p.proname AS function_name,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS args,
    p.prosecdef AS is_security_definer
FROM pg_catalog.pg_proc AS p
JOIN pg_catalog.pg_namespace AS n
    ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'clear_held_bill', 'update_held_bill', 'adjust_inventory_stock',
    'app_has_permission', 'is_admin', 'is_staff', 'has_unit_access'
  )