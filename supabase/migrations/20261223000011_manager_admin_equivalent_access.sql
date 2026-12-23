-- Grant active MANAGER accounts the same application feature access as ADMIN.
-- SUPER_ADMIN identity remains exclusive to the existing super-admin role/flag.
-- Additive and idempotent; does not alter profiles, business records, or transactions.

BEGIN;

-- Keep the role matrix in sync for deployments and integrations that inspect it.
UPDATE public.role_permissions
SET allowed = true, updated_at = now()
WHERE upper(role) = 'MANAGER';

INSERT INTO public.role_permissions (role, feature, allowed)
VALUES
  ('MANAGER','dashboard',true),
  ('MANAGER','pos_carwash',true),
  ('MANAGER','pos_lounge',true),
  ('MANAGER','pos_store',true),
  ('MANAGER','kds',true),
  ('MANAGER','sales_history',true),
  ('MANAGER','inventory_view',true),
  ('MANAGER','inventory_edit',true),
  ('MANAGER','stock_adjust',true),
  ('MANAGER','reports',true),
  ('MANAGER','finance',true),
  ('MANAGER','payroll',true),
  ('MANAGER','commissions_all',true),
  ('MANAGER','commissions_own',true),
  ('MANAGER','staff_view',true),
  ('MANAGER','staff_manage',true),
  ('MANAGER','account_requests',true),
  ('MANAGER','branches_view',true),
  ('MANAGER','branches_manage',true),
  ('MANAGER','settings',true),
  ('MANAGER','settings_admin',true),
  ('MANAGER','filters',true),
  ('MANAGER','receipts',true),
  ('MANAGER','held_bills_clear',true)
ON CONFLICT (role, feature)
DO UPDATE SET allowed = EXCLUDED.allowed, updated_at = now();

-- Managers receive the same ability to administer the role-permission matrix as admins.
DROP POLICY IF EXISTS role_permissions_write_admin ON public.role_permissions;
CREATE POLICY role_permissions_write_admin ON public.role_permissions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND lower(coalesce(p.status, 'active')) NOT IN ('suspended', 'deactivated', 'deleted', 'rejected')
        AND lower(coalesce(p.approval_status, 'approved')) NOT IN ('pending', 'rejected')
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND lower(coalesce(p.status, 'active')) NOT IN ('suspended', 'deactivated', 'deleted', 'rejected')
        AND lower(coalesce(p.approval_status, 'approved')) NOT IN ('pending', 'rejected')
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  );

-- Keep direct Supabase/RLS permission checks consistent with the application.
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

  IF v_disabled
     OR v_status IN ('suspended', 'deactivated', 'deleted', 'rejected')
     OR v_approval IN ('pending', 'rejected') THEN
    RETURN false;
  END IF;

  -- ADMIN-equivalent access for MANAGER; SUPER_ADMIN identity is not changed.
  IF v_is_super OR v_role IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER') THEN
    RETURN true;
  END IF;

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

  RETURN coalesce(v_allowed, false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.app_has_permission(text) TO authenticated;

COMMIT;
