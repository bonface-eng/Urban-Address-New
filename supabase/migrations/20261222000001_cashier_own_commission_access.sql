-- Grant cashiers read access to their own commission records by default.
-- Keep all-employee commission visibility restricted to managers/admins.
BEGIN;

INSERT INTO public.role_permissions (role, feature, allowed, updated_at)
VALUES
  ('CASHIER', 'commissions_all', false, now()),
  ('CASHIER', 'commissions_own', true, now()),
  ('CASHIER_CARWASH', 'commissions_all', false, now()),
  ('CASHIER_CARWASH', 'commissions_own', true, now())
ON CONFLICT (role, feature)
DO UPDATE SET allowed = EXCLUDED.allowed, updated_at = now();

COMMIT;
