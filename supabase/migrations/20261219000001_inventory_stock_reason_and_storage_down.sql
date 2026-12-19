-- =============================================================================
-- ROLLBACK FOR 20261219000001_inventory_stock_reason_and_storage.sql
-- NOTE: Does NOT delete uploaded images or the bucket itself (prevents data loss).
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS "public_assets_admin_insert" ON storage.objects;
DROP POLICY IF EXISTS "public_assets_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "public_assets_admin_delete" ON storage.objects;

ALTER TABLE IF EXISTS public.inventory_stock_change
  DROP COLUMN IF EXISTS reason,
  DROP COLUMN IF EXISTS delta;

COMMIT;
