-- =============================================================================
-- PROPOSED MIGRATION (DO NOT RUN AUTOMATICALLY — REVIEW & RUN AFTER BACKUP)
-- File: 20261219000012_held_bills_clear.sql
-- Purpose:
--   1. Seed `held_bills_clear` permission in public.role_permissions (if table exists).
--   2. Provide atomic SECURITY DEFINER RPC `public.clear_held_bill(p_order_id, p_reason)`
--      so authorised users can safely delete an UNPAID held bill + child rows
--      while keeping direct DELETE on orders/order_items/carwash_jobs revoked.
--   3. Write an audit record for every cleared held bill.
-- Safety:
--   - Refuses PAID, receipted, refunded, or commission-linked orders.
--   - Never restores stock silently (holds do not deduct stock in this app;
--     refuses if inventory_synced = true).
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.role_permissions') IS NOT NULL THEN
    INSERT INTO public.role_permissions (role, feature, allowed) VALUES
      ('SUPER_ADMIN',     'held_bills_clear', true),
      ('ADMIN',           'held_bills_clear', true),
      ('MANAGER',         'held_bills_clear', true),
      ('SUPERVISOR',      'held_bills_clear', false),
      ('CASHIER',         'held_bills_clear', true),
      ('CASHIER_CARWASH', 'held_bills_clear', true),
      ('STOREKEEPER',     'held_bills_clear', false),
      ('ATTENDANT',       'held_bills_clear', false),
      ('KITCHEN',         'held_bills_clear', false)
    ON CONFLICT (role, feature) DO UPDATE SET allowed = EXCLUDED.allowed;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.clear_held_bill(
  p_order_id text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile record;
  v_order record;
  v_role text;
  v_is_admin_or_mgr boolean := false;
  v_units text[] := '{}'::text[];
  v_comm_count integer := 0;
  v_del_items integer := 0;
  v_del_jobs integer := 0;
  v_del_uhb integer := 0;
  v_del_orders integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to continue.' USING ERRCODE = '42501';
  END IF;

  IF p_order_id IS NULL OR btrim(p_order_id) = '' THEN
    RAISE EXCEPTION 'Order reference is missing.' USING ERRCODE = '22023';
  END IF;

  SELECT id, email, display_name, role, is_super_admin, status, approval_status, disabled, assigned_units
    INTO v_profile
    FROM public.profiles
   WHERE id = v_uid;

  IF NOT FOUND
     OR coalesce(v_profile.disabled, false)
     OR lower(coalesce(v_profile.status, '')) IN ('suspended', 'deactivated', 'deleted', 'rejected')
     OR lower(coalesce(v_profile.approval_status, '')) IN ('pending', 'rejected') THEN
    RAISE EXCEPTION 'Your account does not have permission to clear bills.' USING ERRCODE = '42501';
  END IF;

  v_role := upper(btrim(coalesce(v_profile.role, '')));
  IF v_role = 'SUPERADMIN' THEN v_role := 'SUPER_ADMIN'; END IF;
  v_is_admin_or_mgr := coalesce(v_profile.is_super_admin, false)
    OR v_role IN ('SUPER_ADMIN', 'ADMIN', 'MANAGER');

  IF NOT v_is_admin_or_mgr AND v_role NOT IN ('CASHIER', 'CASHIER_CARWASH') THEN
    RAISE EXCEPTION 'You do not have permission to clear held bills.' USING ERRCODE = '42501';
  END IF;

  -- Lock the order row to prevent race with concurrent checkout
  SELECT * INTO v_order
    FROM public.orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'deleted', 0);
  END IF;

  IF upper(coalesce(v_order.status, '')) NOT IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT')
     OR upper(coalesce(v_order.payment_status, '')) IN ('PAID', 'REFUNDED')
     OR v_order.paid_at IS NOT NULL
     OR NULLIF(btrim(coalesce(v_order.payment_ref, '')), '') IS NOT NULL
     OR NULLIF(btrim(coalesce(v_order.payment_receipt, '')), '') IS NOT NULL THEN
    RAISE EXCEPTION 'Only unpaid held bills can be cleared.' USING ERRCODE = '22023';
  END IF;

  IF coalesce(v_order.inventory_synced, false) = true THEN
    RAISE EXCEPTION 'This bill already affected stock and cannot be cleared automatically.' USING ERRCODE = '22023';
  END IF;

  IF NOT v_is_admin_or_mgr THEN
    SELECT coalesce(array_agg(upper(btrim(u))), '{}'::text[]) INTO v_units
      FROM unnest(coalesce(v_profile.assigned_units, '{}'::text[])) AS u
     WHERE btrim(u) <> '';
    IF array_length(v_units, 1) IS NOT NULL
       AND NOT (upper(coalesce(v_order.type, '')) = ANY(v_units)) THEN
      RAISE EXCEPTION 'You can only clear held bills for your assigned station.' USING ERRCODE = '42501';
    END IF;
    IF coalesce(v_order.cashier_id, '') <> v_uid::text THEN
      RAISE EXCEPTION 'You can only clear held bills that you created.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF to_regclass('public.carwash_commission_ledger') IS NOT NULL THEN
    SELECT count(*) INTO v_comm_count
      FROM public.carwash_commission_ledger
     WHERE ticket_id = p_order_id;
    IF v_comm_count > 0 THEN
      RAISE EXCEPTION 'This bill has commission records and cannot be deleted.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF to_regclass('public.order_items') IS NOT NULL THEN
    DELETE FROM public.order_items WHERE order_id = p_order_id;
    GET DIAGNOSTICS v_del_items = ROW_COUNT;
  END IF;

  IF to_regclass('public.carwash_jobs') IS NOT NULL THEN
    DELETE FROM public.carwash_jobs WHERE order_id = p_order_id;
    GET DIAGNOSTICS v_del_jobs = ROW_COUNT;
  END IF;

  IF to_regclass('public.user_held_bills') IS NOT NULL THEN
    DELETE FROM public.user_held_bills WHERE id = p_order_id;
    GET DIAGNOSTICS v_del_uhb = ROW_COUNT;
  END IF;

  DELETE FROM public.orders
   WHERE id = p_order_id
     AND upper(coalesce(status, '')) IN ('PENDING', 'UNPAID', 'AWAITING_PAYMENT');
  GET DIAGNOSTICS v_del_orders = ROW_COUNT;

  IF v_del_orders <> 1 THEN
    RAISE EXCEPTION 'Held bill could not be cleared.' USING ERRCODE = 'P0002';
  END IF;

  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    INSERT INTO public.audit_logs (action, user_id, actor_id, actor_name, actor_type, details, severity, timestamp_ms)
    VALUES (
      'HELD_BILL_CLEARED',
      v_uid::text,
      v_uid::text,
      coalesce(v_profile.display_name, v_profile.email, 'Staff'),
      v_role,
      format('Cleared held %s bill %s (plate=%s, total=KES %s, reason=%s, items=%s, jobs=%s, shadow=%s).',
        coalesce(v_order.type, 'UNKNOWN'),
        p_order_id,
        coalesce(v_order.plate_number, 'N/A'),
        coalesce(v_order.total, 0),
        coalesce(NULLIF(btrim(p_reason), ''), 'Cleared from POS'),
        v_del_items, v_del_jobs, v_del_uhb),
      'INFO',
      (extract(epoch FROM now()) * 1000)::bigint
    );
  END IF;

  IF to_regclass('public.admin_action_log') IS NOT NULL THEN
    INSERT INTO public.admin_action_log (actor_id, actor_email, action, target_type, target_id, snapshot)
    VALUES (
      v_uid::text,
      coalesce(v_profile.email, ''),
      'HELD_BILL_CLEARED',
      'orders',
      p_order_id,
      jsonb_build_object(
        'station', v_order.type,
        'plate_number', v_order.plate_number,
        'total', v_order.total,
        'reason', coalesce(NULLIF(btrim(p_reason), ''), 'Cleared from POS'),
        'order_items_deleted', v_del_items,
        'carwash_jobs_deleted', v_del_jobs,
        'user_held_bills_deleted', v_del_uhb
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'deleted', v_del_orders,
    'order_id', p_order_id,
    'order_items_deleted', v_del_items,
    'carwash_jobs_deleted', v_del_jobs,
    'user_held_bills_deleted', v_del_uhb
  );
END;
$$;

REVOKE ALL ON FUNCTION public.clear_held_bill(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clear_held_bill(text, text) TO authenticated;

COMMIT;
