/**
 * Central feature-access registry & resolution (preserved from reference-repo).
 *
 * Resolution order (never widen beyond this):
 *   0. Suspended / deactivated / deleted / disabled account -> 'none' for everything.
 *   1. SUPER_ADMIN / ADMIN / MANAGER -> 'manage' for everything (protected).
 *   2. Per-user override (feature_access_overrides).
 *   3. Role default (feature_access_defaults, mirrored in ROLE_DEFAULTS).
 *      A CASHIER assigned to the CARWASH unit resolves as CASHIER_CARWASH
 *      for carwash features, falling back to CASHIER defaults elsewhere.
 *   4. Otherwise 'none'.
 */

export type AccessLevel = 'none' | 'view' | 'manage';

export interface FeatureDef {
  key: string;
  label: string;
  description: string;
  section: string;
  route?: string;
}

export const FEATURES: FeatureDef[] = [
  { key: 'dashboard', label: 'Dashboard', description: 'Main dashboard overview', section: 'Overview', route: '/dashboard' },
  { key: 'settings', label: 'Profile & Settings', description: 'Own profile, password, and PIN settings', section: 'Overview', route: '/settings' },
  { key: 'pos', label: 'POS (Lounge / Store / Carwash)', description: 'Point-of-sale terminals for assigned departments', section: 'Operations' },
  { key: 'kds', label: 'Kitchen Board', description: 'Kitchen display board and order prep status', section: 'Operations', route: '/kds' },
  { key: 'inventory', label: 'Inventory', description: 'Stock lists and catalogue overview', section: 'Inventory & Service', route: '/inventory' },
  { key: 'inventory.cost_prices', label: 'Inventory cost prices', description: 'View cost prices and margins', section: 'Inventory & Service', route: '/inventory' },
  { key: 'inventory.delete', label: 'Delete products', description: 'Permanently delete inventory products', section: 'Inventory & Service', route: '/inventory' },
  { key: 'services', label: 'Services (Inventory tab)', description: 'Car wash service catalogue management', section: 'Inventory & Service', route: '/inventory' },
  { key: 'carwash.queue', label: 'Carwash Service Queue', description: 'Vehicle/carpet job queue and assignment', section: 'Car Wash', route: '/pos/carwash' },
  { key: 'carwash.services', label: 'Car Wash Services', description: 'Service catalogue, prices, and rates', section: 'Car Wash', route: '/pos/carwash' },
  { key: 'carwash.attendant_performance', label: 'Attendant Performance', description: 'Per-attendant jobs, revenue, and totals', section: 'Car Wash', route: '/commissions' },
  { key: 'carwash.commissions', label: 'Attendant Commissions', description: 'Commission rules, summaries, and reconciliation', section: 'Car Wash', route: '/commissions' },
  { key: 'carwash.commission_rates', label: 'Commission rates', description: 'Configure per-service commission percentages', section: 'Car Wash', route: '/commissions' },
  { key: 'carwash.commission_payouts', label: 'Commission payouts', description: 'Reconcile and settle earned commissions', section: 'Car Wash', route: '/commissions' },
  { key: 'sales_history', label: 'Sales History', description: 'Transaction history across departments', section: 'Sales & Finance', route: '/sales' },
  { key: 'petty_cash_finance', label: 'Finance', description: 'Financial operations and petty cash', section: 'Sales & Finance', route: '/finance' },
  { key: 'business_reports', label: 'Business Reports', description: 'Operational and turnover reports', section: 'Sales & Finance', route: '/reports' },
  { key: 'payroll', label: 'Staff Payroll', description: 'Payroll periods, pay components, and summaries', section: 'Sales & Finance', route: '/payroll' },
  { key: 'staff_registry', label: 'Staff Registry', description: 'Staff directory, approval, and suspension', section: 'People', route: '/staff' },
  { key: 'access_matrix', label: 'Access Matrix', description: 'Role permissions, overrides, and audit history', section: 'Administration', route: '/access-matrix' },
  { key: 'branches', label: 'Branches & Locations', description: 'Branch records and operational settings', section: 'Administration', route: '/branches' },
];

const V: AccessLevel = 'view';
const M: AccessLevel = 'manage';

export const ROLE_DEFAULTS: Record<string, Partial<Record<string, AccessLevel>>> = {
  SUPERVISOR: {
    dashboard: V, settings: V, inventory: M, 'inventory.cost_prices': V, services: M,
    pos: M, kds: V, 'carwash.queue': M, 'carwash.attendant_performance': M,
    'carwash.commissions': V, 'carwash.commission_payouts': V,
    sales_history: V, petty_cash_finance: M, business_reports: V,
    staff_registry: V, branches: V,
  },
  CASHIER: {
    dashboard: V, settings: V, pos: M, kds: V, sales_history: V, petty_cash_finance: V,
    'carwash.commissions': V,
  },
  CASHIER_CARWASH: {
    'carwash.attendant_performance': V,
    'carwash.commissions': V,
    'carwash.queue': 'none', 'carwash.services': 'none', petty_cash_finance: 'none',
  },
  STOREKEEPER: {
    dashboard: V, settings: V, inventory: M, 'inventory.cost_prices': V, services: M, pos: M,
  },
  ATTENDANT: {
    dashboard: V, settings: V, 'carwash.queue': M, 'carwash.attendant_performance': M, 'carwash.commissions': V,
  },
  KITCHEN: {
    settings: V, kds: M,
  },
  CLIENT: {},
};

export const FEATURE_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SUPERVISOR',
  'CASHIER',
  'CASHIER_CARWASH',
  'STOREKEEPER',
  'ATTENDANT',
  'KITCHEN',
  'CLIENT',
] as const;

export type FeatureRole = (typeof FEATURE_ROLES)[number];

/** Sign-up role selector options matching prompt specification & DB compatibility. */
export const SIGNUP_ROLE_OPTIONS: ReadonlyArray<{
  value: string;
  dbRole: string;
  label: string;
  restricted?: boolean;
  note?: string;
}> = [
  { value: 'SUPER_ADMIN', dbRole: 'SUPER_ADMIN', label: 'SUPER ADMIN', restricted: true, note: 'Requires Primary Super Admin approval' },
  { value: 'ADMIN', dbRole: 'ADMIN', label: 'ADMIN', restricted: true, note: 'Requires Super Admin approval' },
  { value: 'MANAGER', dbRole: 'MANAGER', label: 'MANAGER' },
  { value: 'SUPERVISOR', dbRole: 'SUPERVISOR', label: 'SUPERVISOR' },
  { value: 'CASHIER', dbRole: 'CASHIER', label: 'CASHIER' },
  { value: 'CASHIER_CARWASH', dbRole: 'CASHIER', label: 'CASHIER (CARWASH)', note: 'Stored as CASHIER with CARWASH unit' },
  { value: 'STOREKEEPER', dbRole: 'STOREKEEPER', label: 'STOREKEEPER' },
  { value: 'ATTENDANT', dbRole: 'ATTENDANT', label: 'ATTENDANT' },
  { value: 'KITCHEN', dbRole: 'KITCHEN', label: 'KITCHEN' },
  { value: 'CLIENT', dbRole: 'CLIENT', label: 'CLIENT' },
];

export const ADMIN_STAFF_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER']);
export const ALL_STAFF_ROLES = new Set([
  'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SUPERVISOR', 'CASHIER', 'CASHIER_CARWASH', 'STOREKEEPER', 'ATTENDANT', 'KITCHEN',
]);

export function effectiveRoleKey(role: string | null | undefined, assignedUnits?: readonly string[] | null): string {
  const r = String(role || '').trim().toUpperCase();
  if (r === 'CASHIER' && (assignedUnits || []).some((u) => String(u).toUpperCase() === 'CARWASH')) {
    return 'CASHIER_CARWASH';
  }
  return r;
}

const LEVEL_RANK: Record<AccessLevel, number> = { none: 0, view: 1, manage: 2 };

export function levelAtLeast(level: AccessLevel, min: AccessLevel): boolean {
  return LEVEL_RANK[level] >= LEVEL_RANK[min];
}

export interface FeatureAccessSubject {
  userId?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  status?: string | null;
  disabled?: boolean;
  assignedUnits?: readonly string[] | null;
}

export type FeatureLevelMaps = {
  defaults?: Record<string, Partial<Record<string, AccessLevel>>>;
  overrides?: Record<string, AccessLevel>;
};

const BLOCKED_STATUSES = new Set(['suspended', 'deactivated', 'deleted']);

export function isBlockedProfile(subject: Pick<FeatureAccessSubject, 'disabled' | 'status'>): boolean {
  return subject.disabled === true || BLOCKED_STATUSES.has(String(subject.status || '').toLowerCase());
}

export function resolveFeatureAccess(
  subject: FeatureAccessSubject,
  featureKey: string,
  maps: FeatureLevelMaps = {},
): AccessLevel {
  if (isBlockedProfile(subject)) return 'none';
  const role = String(subject.role || '').trim().toUpperCase();
  if (subject.isSuperAdmin || ADMIN_STAFF_ROLES.has(role)) {
    return 'manage';
  }
  const override = maps.overrides?.[featureKey];
  if (override) return override;

  const defaults = maps.defaults && Object.keys(maps.defaults).length > 0
    ? { ...ROLE_DEFAULTS, ...maps.defaults }
    : ROLE_DEFAULTS;
  const roleKey = effectiveRoleKey(role, subject.assignedUnits);
  if (featureKey === 'carwash.commissions' && role === 'CASHIER') {
    const units = (subject.assignedUnits || []).map((unit) => String(unit).trim().toUpperCase());
    if (!units.includes('STORE') && !units.includes('CARWASH')) return 'none';
  }
  const byRoleKey = defaults[roleKey]?.[featureKey];
  if (byRoleKey) return byRoleKey;
  if (roleKey !== role) {
    const byBaseRole = defaults[role]?.[featureKey];
    if (byBaseRole) return byBaseRole;
  }
  return 'none';
}

export function hasFeatureAccess(
  subject: FeatureAccessSubject,
  featureKey: string,
  minLevel: AccessLevel = 'view',
  maps: FeatureLevelMaps = {},
): boolean {
  return levelAtLeast(resolveFeatureAccess(subject, featureKey, maps), minLevel);
}

export function getAuthorizedHomeRoute(params: {
  role?: string | null;
  isSuperAdmin?: boolean;
  assignedUnits?: readonly string[] | null;
}): string {
  const role = String(params.role || '').trim().toUpperCase();
  if (params.isSuperAdmin || ADMIN_STAFF_ROLES.has(role)) return '/dashboard';
  if (role === 'KITCHEN') return '/kds';
  if (role === 'ATTENDANT') return '/commissions';
  if (role === 'CASHIER' && (params.assignedUnits || []).some((u) => String(u).toUpperCase() === 'CARWASH')) {
    return '/pos/carwash';
  }
  return '/dashboard';
}
