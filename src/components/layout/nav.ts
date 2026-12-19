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
} from 'lucide-react';

export type NavItem = { label: string; href: string; icon: React.ElementType; group: string };

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'Operations' },
  { label: 'Lounge POS', href: '/pos/lounge', icon: Coffee, group: 'Operations' },
  { label: 'Car Wash POS', href: '/pos/carwash', icon: Car, group: 'Operations' },
  { label: 'Retail Shop POS', href: '/pos/store', icon: Store, group: 'Operations' },
  { label: 'Kitchen Board', href: '/kds', icon: ChefHat, group: 'Operations' },
  { label: 'Sales History', href: '/sales', icon: ClipboardList, group: 'Sales & Finance' },
  { label: 'Finance', href: '/finance', icon: Receipt, group: 'Sales & Finance' },
  { label: 'Reports', href: '/reports', icon: BarChart3, group: 'Sales & Finance' },
  { label: 'Staff Payroll', href: '/payroll', icon: Wallet, group: 'Sales & Finance' },
  { label: 'Inventory', href: '/inventory', icon: Package, group: 'Inventory & Service' },
  { label: 'Commissions', href: '/commissions', icon: Banknote, group: 'Inventory & Service' },
  { label: 'Staff', href: '/staff', icon: Users, group: 'People & Admin' },
  { label: 'Access Matrix', href: '/access-matrix', icon: ShieldCheck, group: 'People & Admin' },
  { label: 'Branches', href: '/branches', icon: Building2, group: 'People & Admin' },
];

export const NAV_GROUPS = ['Operations', 'Sales & Finance', 'Inventory & Service', 'People & Admin'];
