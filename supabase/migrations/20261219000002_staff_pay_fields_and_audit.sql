-- =============================================================================
-- PROPOSED MIGRATION (DO NOT RUN AUTOMATICALLY — REVIEW & RUN AFTER BACKUP)
-- File: 20261219000002_staff_pay_fields_and_audit.sql
-- Purpose:
--   1. Add optional staff pay & admin metadata columns on public.profiles
--      with safe CHECK constraints (non-negative salary, allowed frequencies,
--      currency fixed to KES, 0..100 commission override).
--   2. Ensure public.admin_action_log exists and has admin-only SELECT/INSERT
--      RLS policies for staff, inventory, and stock change auditing.
--   3. Prevent non-admins from changing sensitive pay/role/status columns.
-- Safety:
--   - Additive only. No existing rows are modified or deleted.
-- =============================================================================

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS base_salary numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pay_frequency text NOT NULL DEFAULT 'MONTHLY',
  ADD COLUMN IF NOT EXISTS pay_currency text NOT NULL DEFAULT 'KES',
  ADD COLUMN IF NOT EXISTS commission_rate_override numeric(5,2),
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS admin_notes text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_base_salary_non_neg;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_base_salary_non_neg CHECK (base_salary >= 0);

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_pay_frequency_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_pay_frequency_check CHECK (pay_frequency IN ('MONTHLY', 'WEEKLY', 'DAILY'));

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_pay_currency_kes;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_pay_currency_kes CHECK (pay_currency = 'KES');

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_commission_rate_override_range;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_commission_rate_override_range CHECK (
    commission_rate_override IS NULL OR (commission_rate_override >= 0 AND commission_rate_override <= 100)
  );

-- Ensure admin_action_log exists for auditing staff/inventory/stock edits
CREATE TABLE IF NOT EXISTS public.admin_action_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text,
  actor_email text,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_action_log_target
  ON public.admin_action_log (target_type, target_id, created_at DESC);

ALTER TABLE public.admin_action_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_action_log_admin_select ON public.admin_action_log;
CREATE POLICY admin_action_log_admin_select ON public.admin_action_log
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  );

DROP POLICY IF EXISTS admin_action_log_admin_insert ON public.admin_action_log;
CREATE POLICY admin_action_log_admin_insert ON public.admin_action_log
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND coalesce(p.disabled, false) = false
        AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
    )
  );

-- Protect sensitive pay/role/status columns from non-admin self-updates
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_is_admin boolean := false;
BEGIN
  -- Allow server/postgres SQL editor operations
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND coalesce(p.disabled, false) = false
      AND (coalesce(p.is_super_admin, false) OR upper(p.role) IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER'))
  ) INTO caller_is_admin;

  IF NOT caller_is_admin THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.disabled IS DISTINCT FROM OLD.disabled
       OR NEW.approval_status IS DISTINCT FROM OLD.approval_status
       OR NEW.base_salary IS DISTINCT FROM OLD.base_salary
       OR NEW.pay_frequency IS DISTINCT FROM OLD.pay_frequency
       OR NEW.pay_currency IS DISTINCT FROM OLD.pay_currency
       OR NEW.commission_rate_override IS DISTINCT FROM OLD.commission_rate_override
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes THEN
      RAISE EXCEPTION 'Only administrators may change role, status, or pay fields.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();

COMMIT;
