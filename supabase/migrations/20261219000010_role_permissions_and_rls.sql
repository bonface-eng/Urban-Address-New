-- =============================================================================
-- MIGRATION (REVIEW, TAKE A BACKUP, THEN RUN IN THE SUPABASE SQL EDITOR)
-- File: supabase/migrations/20261219000010_role_permissions_and_rls.sql
-- Version: v2 (fixes error 42725 "function public.has_permission(unknown) is not unique")
--
-- WHAT WAS WRONG
--   Your database already contains one or more functions named has_permission
--   (different argument lists). Calling has_permission('inventory_edit') with a
--   bare string literal made Postgres unable to pick one, so it failed.
--
-- WHAT THIS VERSION DOES DIFFERENTLY
--   1. The helper is renamed to public.app_has_permission(text). It cannot clash
--      with, or overwrite, any existing has_permission function, so nothing that
--      already depends on the old function is affected.
--   2. Every call passes an explicit ::text cast.
--   3. The helper reads profile fields through to_jsonb(), so it does not crash
--      if an optional column (approval_status, assigned_units, disabled,
--      status, is_super_admin) is missing. Missing values use safe defaults.
--   4. Everything is additive and idempotent. Nothing is deleted or overwritten.
--
-- Purpose:
--   1. Create public.role_permissions(role, feature, allowed), seeded with the
--      defaults from src/lib/permissions.ts (deny by default).
--   2. Create public.app_has_permission(p_feature text), SECURITY DEFINER,
--      respecting disabled/pending/rejected status and the admin lock-in
--      (admins always keep full access), plus the CASHIER_CARWASH pseudo-role.
--   3. Add one safe, additive policy only where RLS is ALREADY enabled
--      (it never enables RLS on a table for you).
--
-- Future extensibility (NOT created in this release):
--   A future public.user_permission_overrides (user_id, feature, granted,
--   granted_by, granted_at) can be checked inside app_has_permission() ahead
--   of role_permissions.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. role_permissions table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role       text        NOT NULL,
  feature    text        NOT NULL,
  allowed    boolean     NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role, feature)
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS role_permissions_select_authenticated ON public.role_permissions;
CREATE POLICY role_permissions_select_authenticated ON public.role_permissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND lower(coalesce(p.status, 'active')) NOT IN ('suspended', 'deactivated', 'deleted', 'rejected')
    )
  );

DROP POLICY IF EXISTS role_permissions_write_admin ON public.role_permissions;
CREATE POLICY role_permissions_write_admin ON public.role_permissions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN'))
    )
  );

GRANT SELECT ON public.role_permissions TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Helper function (uniquely named, so it cannot collide with has_permission)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_has_permission(p_feature text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_row       jsonb;
  v_role      text;
  v_is_super  boolean;
  v_disabled  boolean;
  v_status    text;
  v_approval  text;
  v_units     text[];
  v_effective text;
  v_allowed   boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  -- Read the profile as JSON so missing optional columns never cause an error.
  SELECT to_jsonb(p) INTO v_row
  FROM public.profiles p
  WHERE p.id = v_uid
  LIMIT 1;

  IF v_row IS NULL THEN
    RETURN false;
  END IF;

  v_role     := upper(trim(coalesce(v_row->>'role', '')));
  v_is_super := coalesce((v_row->>'is_super_admin')::boolean, false);
  v_disabled := coalesce((v_row->>'disabled')::boolean, false);
  v_status   := lower(coalesce(v_row->>'status', 'active'));
  v_approval := lower(coalesce(v_row->>'approval_status', 'approved'));

  IF jsonb_typeof(v_row->'assigned_units') = 'array' THEN
    SELECT coalesce(array_agg(upper(u)), ARRAY[]::text[])
      INTO v_units
    FROM jsonb_array_elements_text(v_row->'assigned_units') AS u;
  ELSE
    v_units := ARRAY[]::text[];
  END IF;

  -- Blocked accounts never get access.
  IF v_disabled
     OR v_status IN ('suspended', 'deactivated', 'deleted', 'rejected')
     OR v_approval IN ('pending', 'rejected') THEN
    RETURN false;
  END IF;

  -- Admins always keep full access (no lock-out).
  IF v_is_super OR v_role IN ('SUPER_ADMIN', 'ADMIN') THEN
    RETURN true;
  END IF;

  -- Cashiers assigned ONLY to the car wash use the CASHIER_CARWASH defaults.
  v_effective := v_role;
  IF v_role = 'CASHIER'
     AND 'CARWASH' = ANY (v_units)
     AND NOT ('LOUNGE' = ANY (v_units))
     AND NOT ('STORE'  = ANY (v_units)) THEN
    v_effective := 'CASHIER_CARWASH';
  END IF;

  SELECT rp.allowed INTO v_allowed
  FROM public.role_permissions rp
  WHERE rp.role = v_effective
    AND rp.feature = p_feature
  LIMIT 1;

  RETURN coalesce(v_allowed, false);   -- deny by default
END;
$$;

GRANT EXECUTE ON FUNCTION public.app_has_permission(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Seed default role permissions (matches src/lib/permissions.ts)
-- -----------------------------------------------------------------------------
INSERT INTO public.role_permissions (role, feature, allowed)
VALUES
  -- MANAGER
  ('MANAGER','dashboard',true),('MANAGER','pos_carwash',true),('MANAGER','pos_lounge',true),('MANAGER','pos_store',true),
  ('MANAGER','kds',true),('MANAGER','sales_history',true),('MANAGER','inventory_view',true),('MANAGER','inventory_edit',true),
  ('MANAGER','stock_adjust',true),('MANAGER','reports',true),('MANAGER','finance',true),('MANAGER','payroll',true),
  ('MANAGER','commissions_all',true),('MANAGER','commissions_own',true),('MANAGER','staff_view',true),('MANAGER','staff_manage',true),
  ('MANAGER','account_requests',false),('MANAGER','branches_view',true),('MANAGER','branches_manage',false),
  ('MANAGER','settings',true),('MANAGER','settings_admin',false),('MANAGER','filters',true),('MANAGER','receipts',true),
  -- SUPERVISOR
  ('SUPERVISOR','dashboard',true),('SUPERVISOR','pos_carwash',true),('SUPERVISOR','pos_lounge',true),('SUPERVISOR','pos_store',true),
  ('SUPERVISOR','kds',true),('SUPERVISOR','sales_history',true),('SUPERVISOR','inventory_view',true),('SUPERVISOR','inventory_edit',true),
  ('SUPERVISOR','stock_adjust',true),('SUPERVISOR','reports',true),('SUPERVISOR','finance',true),('SUPERVISOR','payroll',false),
  ('SUPERVISOR','commissions_all',true),('SUPERVISOR','commissions_own',true),('SUPERVISOR','staff_view',true),('SUPERVISOR','staff_manage',false),
  ('SUPERVISOR','account_requests',false),('SUPERVISOR','branches_view',true),('SUPERVISOR','branches_manage',false),
  ('SUPERVISOR','settings',true),('SUPERVISOR','settings_admin',false),('SUPERVISOR','filters',true),('SUPERVISOR','receipts',true),
  -- CASHIER (least privilege)
  ('CASHIER','dashboard',true),('CASHIER','pos_carwash',true),('CASHIER','pos_lounge',true),('CASHIER','pos_store',true),
  ('CASHIER','kds',true),('CASHIER','sales_history',true),('CASHIER','inventory_view',false),('CASHIER','inventory_edit',false),
  ('CASHIER','stock_adjust',false),('CASHIER','reports',false),('CASHIER','finance',false),('CASHIER','payroll',false),
  ('CASHIER','commissions_all',false),('CASHIER','commissions_own',false),('CASHIER','staff_view',false),('CASHIER','staff_manage',false),
  ('CASHIER','account_requests',false),('CASHIER','branches_view',false),('CASHIER','branches_manage',false),
  ('CASHIER','settings',true),('CASHIER','settings_admin',false),('CASHIER','filters',true),('CASHIER','receipts',true),
  -- CASHIER_CARWASH
  ('CASHIER_CARWASH','dashboard',true),('CASHIER_CARWASH','pos_carwash',true),('CASHIER_CARWASH','sales_history',true),
  ('CASHIER_CARWASH','commissions_all',true),('CASHIER_CARWASH','commissions_own',true),('CASHIER_CARWASH','settings',true),
  ('CASHIER_CARWASH','filters',true),('CASHIER_CARWASH','receipts',true),
  -- STOREKEEPER
  ('STOREKEEPER','dashboard',true),('STOREKEEPER','pos_store',true),('STOREKEEPER','inventory_view',true),
  ('STOREKEEPER','inventory_edit',true),('STOREKEEPER','stock_adjust',true),('STOREKEEPER','settings',true),
  ('STOREKEEPER','filters',true),('STOREKEEPER','receipts',true),
  -- ATTENDANT
  ('ATTENDANT','dashboard',true),('ATTENDANT','commissions_own',true),('ATTENDANT','settings',true),('ATTENDANT','filters',true),
  -- KITCHEN
  ('KITCHEN','kds',true),('KITCHEN','settings',true)
ON CONFLICT (role, feature) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Additive inventory policy (only where RLS is already enabled)
--
-- NOTE: This is a PERMISSIVE policy, so it only ADDS access for roles holding
-- inventory_edit or stock_adjust. It deliberately does NOT restrict anyone.
-- A RESTRICTIVE policy here would also block cashiers from deducting stock
-- during checkout and would break sales.
-- Explicit ::text casts are required because other has_permission overloads
-- exist in this database.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class
    WHERE relnamespace = 'public'::regnamespace
      AND relname = 'inventory'
      AND relrowsecurity
  ) THEN
    DROP POLICY IF EXISTS inventory_permission_update ON public.inventory;
    CREATE POLICY inventory_permission_update ON public.inventory
      FOR UPDATE TO authenticated
      USING (
        public.app_has_permission('inventory_edit'::text)
        OR public.app_has_permission('stock_adjust'::text)
      )
      WITH CHECK (
        public.app_has_permission('inventory_edit'::text)
        OR public.app_has_permission('stock_adjust'::text)
      );
  END IF;
END $$;

COMMIT;

-- =============================================================================
-- VERIFY (run after the migration; read-only)
--   SELECT role, count(*) FILTER (WHERE allowed) AS allowed_features
--   FROM public.role_permissions GROUP BY role ORDER BY role;
--
--   -- Shows every has_permission-style function so you can see the old overloads:
--   SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
--   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--   WHERE n.nspname = 'public' AND p.proname IN ('has_permission','app_has_permission');
-- =============================================================================

-- =============================================================================
-- ROLLBACK (run only if you need to undo this migration)
--   BEGIN;
--   DROP POLICY IF EXISTS inventory_permission_update ON public.inventory;
--   DROP FUNCTION IF EXISTS public.app_has_permission(text);
--   DROP TABLE IF EXISTS public.role_permissions;
--   COMMIT;
-- =============================================================================
