-- Preserve a read-only snapshot whenever the existing clear_held_bill RPC deletes an unpaid held order.
-- This is additive: it does not change the existing clearance authorization or delete workflow.
BEGIN;

CREATE TABLE IF NOT EXISTS public.held_bill_clear_archive (
  order_id text PRIMARY KEY,
  cashier_id text NOT NULL,
  cleared_by text,
  cleared_at timestamptz NOT NULL DEFAULT now(),
  reason text,
  order_snapshot jsonb NOT NULL
);

ALTER TABLE public.held_bill_clear_archive ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.held_bill_clear_archive TO authenticated;

DROP POLICY IF EXISTS held_bill_clear_archive_read_own ON public.held_bill_clear_archive;
CREATE POLICY held_bill_clear_archive_read_own ON public.held_bill_clear_archive
  FOR SELECT TO authenticated
  USING (cashier_id = auth.uid()::text);

CREATE OR REPLACE FUNCTION public.archive_cleared_held_bill()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF upper(coalesce(OLD.status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
     AND nullif(btrim(coalesce(OLD.cashier_id::text, '')), '') IS NOT NULL THEN
    INSERT INTO public.held_bill_clear_archive
      (order_id, cashier_id, cleared_by, cleared_at, reason, order_snapshot)
    VALUES
      (OLD.id::text, OLD.cashier_id::text, auth.uid()::text, now(),
       'Cleared through authorized held-bill workflow', to_jsonb(OLD))
    ON CONFLICT (order_id) DO NOTHING;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS orders_archive_cleared_held_bill ON public.orders;
CREATE TRIGGER orders_archive_cleared_held_bill
  BEFORE DELETE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.archive_cleared_held_bill();

REVOKE ALL ON FUNCTION public.archive_cleared_held_bill() FROM PUBLIC;
COMMIT;

-- Verify after applying:
-- SELECT order_id, cashier_id, cleared_by, cleared_at, order_snapshot->>'status' AS prior_status
-- FROM public.held_bill_clear_archive ORDER BY cleared_at DESC LIMIT 50;
