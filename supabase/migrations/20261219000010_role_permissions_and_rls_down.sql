-- =============================================================================
-- ROLLBACK FOR 20261219000010_role_permissions_and_rls.sql
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS inventory_permission_update ON public.inventory;
DROP FUNCTION IF EXISTS public.has_permission(text);
DROP TABLE IF EXISTS public.role_permissions;

COMMIT;
