import {
  LayoutDashboard,
  Package,
  ClipboardList,
  Users,
  Banknote,
  Receipt,
  BarChart3,
  Coffee,
  Car,
  Store,
  ChefHat,
  Wallet,
  ShieldCheck,
  Building2,
  LockKeyhole,
} from 'lucide-react';
import type { FeatureKey } from '@/lib/permissions';

export type NavItem = {
  label: string;
  href: string;
  icon: React.ElementType;
  group: string;
  feature: FeatureKey | 'commissions_any';
  superOnly?: boolean;
  unit?: 'LOUNGE' | 'STORE' | 'CARWASH';
};

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'Operations', feature: 'dashboard' },
  { label: 'Lounge POS', href: '/pos/lounge', icon: Coffee, group: 'Operations', feature: 'pos_lounge' },
  { label: 'Car Wash POS', href: '/pos/carwash', icon: Car, group: 'Operations', feature: 'pos_carwash' },
  { label: 'Retail Shop POS', href: '/pos/store', icon: Store, group: 'Operations', feature: 'pos_store' },
  { label: 'Kitchen Board', href: '/kds', icon: ChefHat, group: 'Operations', feature: 'kds' },
  { label: 'Sales History', href: '/sales', icon: ClipboardList, group: 'Sales & Finance', feature: 'sales_history' },
  { label: 'Finance', href: '/finance', icon: Receipt, group: 'Sales & Finance', feature: 'finance' },
  { label: 'Reports', href: '/reports', icon: BarChart3, group: 'Sales & Finance', feature: 'reports' },
  { label: 'Staff Payroll', href: '/payroll', icon: Wallet, group: 'Sales & Finance', feature: 'payroll' },
  { label: 'Inventory', href: '/inventory', icon: Package, group: 'Inventory & Service', feature: 'inventory_view' },
  { label: 'Attendant Commissions', href: '/commissions', icon: Banknote, group: 'Inventory & Service', feature: 'commissions_any' },
  { label: 'Staff', href: '/staff', icon: Users, group: 'People & Admin', feature: 'staff_view' },
  { label: 'Access Matrix', href: '/access-matrix', icon: ShieldCheck, group: 'People & Admin', feature: 'account_requests' },
  { label: 'Roles & Access', href: '/roles', icon: LockKeyhole, group: 'People & Admin', feature: 'settings_admin' },
  { label: 'Branches', href: '/branches', icon: Building2, group: 'People & Admin', feature: 'branches_view' },
];

export const NAV_GROUPS = ['Operations', 'Sales & Finance', 'Inventory & Service', 'People & Admin'];

function canSeeNavItem(item: NavItem, perms: Record<FeatureKey, boolean>): boolean {
  if (item.feature === 'commissions_any') {
    return Boolean(perms.commissions_all || perms.commissions_own);
  }
  return Boolean(perms[item.feature]);
}