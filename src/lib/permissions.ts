/**
 * SINGLE SOURCE OF TRUTH for role-based feature access (deny by default).
 *
 * Used identically across:
 *   (a) UI navigation & button visibility (AppShell + pages)
 *   (b) Server-side page/layout guards (src/lib/server-permissions.ts)
 *   (c) Server route handlers (requirePermission / canAccess)
 *   (d) Database RLS seed mirror (supabase/migrations/20261219000010_role_permissions_and_rls.sql)
 *
 * Future extensibility: a `user_permission_overrides(user_id, feature, granted, granted_by, granted_at)`
 * table can layer on top of `role_permissions` without changing callers.
 */

export const FEATURE_KEYS = [
  'dashboard',
  'pos_carwash',
  'pos_lounge',
  'pos_store',
  'kds',
  'sales_history',
  'inventory_view',
  'inventory_edit',
  'stock_adjust',
  'reports',
  'finance',
  'payroll',
  'commissions_all',
  'commissions_own',
  'staff_view',
  'staff_manage',
  'account_requests',
  'branches_view',
  'branches_manage',
  'settings',
  'settings_admin',
  'filters',
  'receipts',
  'held_bills_clear',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FEATURE_METADATA: Record<FeatureKey, { label: string; group: string; description: string }> = {
  dashboard: { label: 'Dashboard', group: 'Operations', description: 'View business summary dashboard' },
  pos_carwash: { label: 'Car Wash POS', group: 'Operations', description: 'Create, hold, recall, and pay car wash bills' },
  pos_lounge: { label: 'Lounge POS', group: 'Operations', description: 'Create, hold, recall, and pay lounge bills' },
  pos_store: { label: 'Retail Shop POS', group: 'Operations', description: 'Create, hold, recall, and pay store bills' },
  kds: { label: 'Kitchen Board', group: 'Operations', description: 'View and update kitchen prep orders' },
  sales_history: { label: 'Sales History', group: 'Sales & Finance', description: 'View past transactions and receipts' },
  inventory_view: { label: 'View Inventory', group: 'Inventory & Service', description: 'Browse stock levels and prices' },
  inventory_edit: { label: 'Edit Inventory', group: 'Inventory & Service', description: 'Create, edit, archive products and upload images' },
  stock_adjust: { label: 'Adjust Stock', group: 'Inventory & Service', description: 'Use + / − stock controls with reasons' },
  reports: { label: 'Business Reports', group: 'Sales & Finance', description: 'View turnover reports and export CSV' },
  finance: { label: 'Finance & Petty Cash', group: 'Sales & Finance', description: 'View revenue breakdown and petty cash' },
  payroll: { label: 'Staff Payroll', group: 'Sales & Finance', description: 'View salaries, advances, and payroll summaries' },
  commissions_all: { label: 'All Attendant Commissions', group: 'Inventory & Service', description: "View all attendants' commissions and print all slips" },
  commissions_own: { label: 'Own Attendant Commission', group: 'Inventory & Service', description: 'View own jobs, attendant commission, and payslip only' },
  staff_view: { label: 'View Staff', group: 'People & Admin', description: 'View staff directory (no salary data)' },
  staff_manage: { label: 'Manage Staff', group: 'People & Admin', description: 'Edit staff details, pay settings, and deactivate' },
  account_requests: { label: 'Account Requests', group: 'People & Admin', description: 'Approve or decline new staff sign-ups' },
  branches_view: { label: 'View Branches', group: 'People & Admin', description: 'View business branches and locations' },
  branches_manage: { label: 'Manage Branches', group: 'People & Admin', description: 'Create and edit branch settings' },
  settings: { label: 'Profile Settings', group: 'Account', description: 'Update own profile, password, and PIN' },
  settings_admin: { label: 'Roles & Admin Settings', group: 'People & Admin', description: 'View Roles & Access matrix and system settings' },
  filters: { label: 'Period & Station Filters', group: 'Operations', description: 'Filter views by date range and station' },
  receipts: { label: 'Receipts & Reprints', group: 'Operations', description: 'Preview, print, and reprint receipts' },
  held_bills_clear: { label: 'Clear Held Bills', group: 'Operations', description: 'Admins/managers clear any unpaid held bill; cashiers clear only their own at assigned stations' },
};

export const APP_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SUPERVISOR',
  'CASHIER',
  'CASHIER_CARWASH',
  'STOREKEEPER',
  'ATTENDANT',
  'KITCHEN',
] as const;

export type AppRole = (typeof APP_ROLES)[number];

const ALL_FEATURES: readonly FeatureKey[] = FEATURE_KEYS;

function makeSet(keys: readonly FeatureKey[]): Record<FeatureKey, boolean> {
  const map = {} as Record<FeatureKey, boolean>;
  for (const k of FEATURE_KEYS) map[k] = false;
  for (const k of keys) map[k] = true;
  return map;
}

/**
 * Default deny-by-default role -> feature permissions.
 *
 * Decisions applied (flagged for owner confirmation):
 * - SUPER_ADMIN & ADMIN: full access (locked, cannot be revoked).
 * - MANAGER: operations, reports, finance, payroll, inventory edit/stock, staff manage (non-admins);
 *   account_requests and settings_admin reserved for ADMIN/SUPER_ADMIN.
 * - CASHIER: POS (for assigned stations), receipts, sales history, kds view, dashboard, filters, own settings;
 *   DENIED finance, reports, staff, salaries, inventory editing/stock adjust, commissions of others, admin settings.
 * - CASHIER_CARWASH: derived pseudo-role when role = CASHIER and assigned_units includes CARWASH.
 * - STOREKEEPER: store POS + inventory view/edit/stock adjust + own settings.
 * - ATTENDANT: own commission/payslip + dashboard + own settings.
 * - KITCHEN: kitchen board + own settings.
 * - CLIENT / unknown / blocked / pending / rejected: ZERO features.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<AppRole, Record<FeatureKey, boolean>> = {
  SUPER_ADMIN: makeSet(ALL_FEATURES),
  ADMIN: makeSet(ALL_FEATURES),
  MANAGER: makeSet(ALL_FEATURES),
  /* Previous granular manager permissions retained in git history; managers now match ADMIN feature access. */
  /* MANAGER: makeSet([
    'dashboard', 'pos_carwash', 'pos_lounge', 'pos_store', 'kds',
    'sales_history', 'inventory_view', 'inventory_edit', 'stock_adjust',
    'reports', 'finance', 'payroll', 'commissions_all', 'commissions_own',
    'staff_view', 'staff_manage', 'branches_view', 'settings', 'filters', 'receipts',
    'held_bills_clear',
  ]), */
  SUPERVISOR: makeSet([
    'dashboard', 'pos_carwash', 'pos_lounge', 'pos_store', 'kds',
    'sales_history', 'inventory_view', 'inventory_edit', 'stock_adjust',
    'reports', 'finance', 'commissions_all', 'commissions_own',
    'staff_view', 'branches_view', 'settings', 'filters', 'receipts',
  ]),
  CASHIER: makeSet([
    'dashboard', 'pos_lounge', 'pos_store', 'pos_carwash', 'kds',
    'sales_history', 'commissions_own', 'settings', 'filters', 'receipts', 'held_bills_clear',
  ]),
  CASHIER_CARWASH: makeSet([
    'dashboard', 'pos_carwash', 'sales_history', 'commissions_own',
    'settings', 'filters', 'receipts', 'held_bills_clear',
  ]),
  STOREKEEPER: makeSet([
    'dashboard', 'pos_store', 'inventory_view', 'inventory_edit', 'stock_adjust',
    'settings', 'filters', 'receipts',
  ]),
  ATTENDANT: makeSet([
    'dashboard', 'commissions_own', 'settings', 'filters',
  ]),
  KITCHEN: makeSet([
    'kds', 'settings',
  ]),
};

export interface PermissionSubject {
  role?: string | null;
  isSuperAdmin?: boolean;
  status?: string | null;
  approvalStatus?: string | null;
  disabled?: boolean | null;
  assignedUnits?: readonly string[] | null;
}

const BLOCKED_STATUSES = new Set(['suspended', 'deactivated', 'deleted', 'rejected']);

export function normalizeRole(role: string | null | undefined): string {
  const clean = String(role || '').trim().toUpperCase();
  if (clean === 'SUPERADMIN') return 'SUPER_ADMIN';
  return clean;
}

export function resolveEffectiveRole(subject: PermissionSubject): AppRole | null {
  if (subject.isSuperAdmin) return 'SUPER_ADMIN';
  const base = normalizeRole(subject.role);
  if (base === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (base === 'ADMIN') return 'ADMIN';
  if (base === 'MANAGER') return 'MANAGER';
  if (base === 'SUPERVISOR') return 'SUPERVISOR';
  if (base === 'STOREKEEPER') return 'STOREKEEPER';
  if (base === 'ATTENDANT') return 'ATTENDANT';
  if (base === 'KITCHEN') return 'KITCHEN';
  if (base === 'CASHIER') {
    const units = (subject.assignedUnits || []).map((u) => String(u).trim().toUpperCase());
    if (units.includes('CARWASH') && !units.includes('LOUNGE') && !units.includes('STORE')) {
      return 'CASHIER_CARWASH';
    }
    return 'CASHIER';
  }
  return null;
}

export function isAccountActive(subject: PermissionSubject): boolean {
  if (subject.disabled === true) return false;
  if (BLOCKED_STATUSES.has(String(subject.status || '').trim().toLowerCase())) return false;
  const ap = String(subject.approvalStatus || '').trim().toLowerCase();
  if (ap === 'pending' || ap === 'rejected') return false;
  return true;
}

export function isFullAdmin(subject: PermissionSubject): boolean {
  if (!isAccountActive(subject)) return false;
  if (subject.isSuperAdmin) return true;
  const r = normalizeRole(subject.role);
  return r === 'SUPER_ADMIN' || r === 'ADMIN' || r === 'MANAGER';
}

export type RolePermissionsTable = Partial<Record<string, Partial<Record<FeatureKey, boolean>>>>;

/**
 * Checks whether `subject` is allowed to use `feature`.
 * Deny by default: unknown roles, CLIENTs, pending/rejected/suspended accounts always return false.
 * ADMIN, SUPER_ADMIN and MANAGER retain full application feature access (no lock-out).
 * Cashiers with explicit assigned_units are further scoped to those POS stations.
 */
export function canAccess(
  subject: PermissionSubject | null | undefined,
  feature: FeatureKey,
  dbRoleMatrix?: RolePermissionsTable | null,
): boolean {
  if (!subject || !isAccountActive(subject)) return false;
  if (isFullAdmin(subject)) return true;

  const effective = resolveEffectiveRole(subject);
  if (!effective) return false;

  // Station scoping for cashiers who have explicit assigned_units
  if (effective === 'CASHIER' || effective === 'CASHIER_CARWASH') {
    const units = (subject.assignedUnits || []).map((u) => String(u).trim().toUpperCase()).filter(Boolean);
    if (units.length > 0) {
      if (feature === 'pos_lounge' && !units.includes('LOUNGE')) return false;
      if (feature === 'pos_store' && !units.includes('STORE')) return false;
      if (feature === 'pos_carwash' && !units.includes('CARWASH')) return false;
      if (feature === 'kds' && !units.includes('LOUNGE') && !units.includes('KITCHEN')) return false;
    }
  }

  // Attendant accounts do not receive the Attendant Commissions workspace.
  if (feature === 'commissions_own' && effective === 'ATTENDANT') return false;

  // Store and Car Wash cashiers can view only their own commissions.
  // Do not expose the Car Wash commission workspace to Lounge-only cashiers.
  if (feature === 'commissions_own' && effective === 'CASHIER') {
    const units = (subject.assignedUnits || []).map((u) => String(u).trim().toUpperCase());
    if (!units.includes('STORE') && !units.includes('CARWASH')) return false;
  }

  // Optional DB overrides from role_permissions (never disables admin access).
  const dbVal = dbRoleMatrix?.[effective]?.[feature];
  if (typeof dbVal === 'boolean') return dbVal;

  return DEFAULT_ROLE_PERMISSIONS[effective]?.[feature] === true;
}

/** Route -> required FeatureKey (returns null only for unknown/unrestricted shell routes). */
export const ROUTE_FEATURE_MAP: ReadonlyArray<{ prefix: string; feature: FeatureKey | 'commissions_any' }> = [
  { prefix: '/dashboard', feature: 'dashboard' },
  { prefix: '/pos/carwash', feature: 'pos_carwash' },
  { prefix: '/pos/lounge', feature: 'pos_lounge' },
  { prefix: '/pos/store', feature: 'pos_store' },
  { prefix: '/kds', feature: 'kds' },
  { prefix: '/sales', feature: 'sales_history' },
  { prefix: '/finance', feature: 'finance' },
  { prefix: '/reports', feature: 'reports' },
  { prefix: '/payroll', feature: 'payroll' },
  { prefix: '/inventory', feature: 'inventory_view' },
  { prefix: '/commissions', feature: 'commissions_any' },
  { prefix: '/staff', feature: 'staff_view' },
  { prefix: '/access-matrix', feature: 'account_requests' },
  { prefix: '/roles', feature: 'settings_admin' },
  { prefix: '/branches', feature: 'branches_view' },
  { prefix: '/settings', feature: 'settings' },
];

export function canAccessRoute(
  subject: PermissionSubject | null | undefined,
  pathname: string,
  dbRoleMatrix?: RolePermissionsTable | null,
): boolean {
  if (!subject || !isAccountActive(subject)) return false;
  if (isFullAdmin(subject)) return true;

  const entry = ROUTE_FEATURE_MAP.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (!entry) return false; // Deny unknown routes by default
  if (entry.feature === 'commissions_any') {
    return canAccess(subject, 'commissions_all', dbRoleMatrix) || canAccess(subject, 'commissions_own', dbRoleMatrix);
  }
  return canAccess(subject, entry.feature, dbRoleMatrix);
}

/** Picks the first safe route a user is allowed to open after losing access or signing in. */
export function getFirstAllowedRoute(
  subject: PermissionSubject | null | undefined,
  dbRoleMatrix?: RolePermissionsTable | null,
): string | null {
  if (!subject || !isAccountActive(subject)) return null;
  const preferred = [
    '/dashboard',
    '/kds',
    '/commissions',
    '/pos/carwash',
    '/pos/lounge',
    '/pos/store',
    '/inventory',
    '/settings',
  ];
  for (const href of preferred) {
    if (canAccessRoute(subject, href, dbRoleMatrix)) return href;
  }
  return null;
}

export function buildResolvedPermissionsMap(
  subject: PermissionSubject | null | undefined,
  dbRoleMatrix?: RolePermissionsTable | null,
): Record<FeatureKey, boolean> {
  const result = {} as Record<FeatureKey, boolean>;
  for (const key of FEATURE_KEYS) {
    result[key] = canAccess(subject, key, dbRoleMatrix);
  }
  return result;
}
