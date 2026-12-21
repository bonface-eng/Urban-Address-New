-- Rollback for 20261219000012_held_bills_clear.sql
BEGIN;

DROP FUNCTION IF EXISTS public.clear_held_bill(text, text);

DO $$
BEGIN
  IF to_regclass('public.role_permissions') IS NOT NULL THEN
    DELETE FROM public.role_permissions WHERE feature = 'held_bills_clear';
  END IF;
END $$;

COMMIT;
