-- =============================================================================
-- ROLLBACK FOR 20261219000002_staff_pay_fields_and_audit.sql
-- NOTE: Keeps base_salary & admin_action_log to prevent accidental data loss.
-- =============================================================================

BEGIN;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
DROP FUNCTION IF EXISTS public.guard_profile_sensitive_columns();

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_commission_rate_override_range,
  DROP CONSTRAINT IF EXISTS profiles_pay_currency_kes,
  DROP CONSTRAINT IF EXISTS profiles_pay_frequency_check,
  DROP CONSTRAINT IF EXISTS profiles_base_salary_non_neg;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS admin_notes,
  DROP COLUMN IF EXISTS start_date,
  DROP COLUMN IF EXISTS commission_rate_override,
  DROP COLUMN IF EXISTS pay_currency,
  DROP COLUMN IF EXISTS pay_frequency;

COMMIT;
