-- =============================================================================
-- READ-ONLY VERIFICATION: Run AFTER 20261219000101_delete_selected_held_bills.sql
-- File: supabase/maintenance/20261219000103_verify_after_delete_held_bills.sql
--
-- Expected:
--   1. remaining_in_orders = 0
--   2. backup_orders_count = 9
--   3. after_held_orders_count = baseline_held_orders_count - 9
-- =============================================================================

-- 1. Confirm none of the 9 selected bills remain in public.orders
SELECT o.id, o.plate_number, o.total, o.status, o.created_at
FROM public.orders o
JOIN public._backup_deleted_held_bills_20261219_orders b ON b.id = o.id;

-- 2. Confirm backup counts match expectations (orders must be 9)
SELECT 'backup_orders' AS check_name, count(*) AS row_count
FROM public._backup_deleted_held_bills_20261219_orders
UNION ALL
SELECT 'remaining_target_orders', count(*)
FROM public.orders o
JOIN public._backup_deleted_held_bills_20261219_orders b ON b.id = o.id
UNION ALL
SELECT 'after_held_orders_count', count(*)
FROM public.orders
WHERE upper(coalesce(status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
UNION ALL
SELECT 'after_paid_orders_count', count(*)
FROM public.orders
WHERE upper(coalesce(status, '')) = 'PAID';

-- 3. Confirm audit entry recorded (if audit tables exist)
SELECT action, details, created_at
FROM public.audit_logs
WHERE action = 'ADMIN_CLEANUP_HELD_BILLS'
ORDER BY created_at DESC
LIMIT 5;
