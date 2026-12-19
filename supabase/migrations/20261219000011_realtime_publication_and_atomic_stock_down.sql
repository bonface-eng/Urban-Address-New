-- =============================================================================
-- ROLLBACK FOR 20261219000011_realtime_publication_and_atomic_stock.sql
-- =============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.adjust_inventory_stock(text, numeric, text, text);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['inventory', 'carwash_services', 'orders', 'profiles'] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = tbl AND c.relkind = 'r'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY DEFAULT', tbl);
    END IF;
  END LOOP;
END $$;

COMMIT;
