-- =============================================================================
-- ROLLBACK FOR 20261219000003_inventory_recovery.sql
-- Removes ONLY rows inserted by recovery batch RECOVERY_BATCH_20261219.
-- Never touches any pre-existing inventory or service rows.
-- =============================================================================

BEGIN;

DELETE FROM public.inventory
WHERE source_ref LIKE 'RECOVERY_BATCH_20261219:%';

DELETE FROM public.carwash_services
WHERE id = 'wash-motorbike-100'
  AND NOT EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.items::text ILIKE '%wash-motorbike-100%'
  );

COMMIT;
