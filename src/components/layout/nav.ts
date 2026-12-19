import {
  LayoutDashboard, Package, ClipboardList, Users, Banknote, Receipt, BarChart3,
  Coffee, Car, Store
} from 'lucide-react';

export type NavItem = { label: string; href: string; icon: any; group: string };

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'Operations' },
  { label: 'Lounge POS', href: '/pos/lounge', icon: Coffee, group: 'Operations' },
  { label: 'Car Wash POS', href: '/pos/carwash', icon: Car, group: 'Operations' },
  { label: 'Retail Shop POS', href: '/pos/store', icon: Store, group: 'Operations' },
  { label: 'Sales History', href: '/sales', icon: ClipboardList, group: 'Sales & Finance' },
  { label: 'Finance', href: '/finance', icon: Receipt, group: 'Sales & Finance' },
  { label: 'Reports', href: '/reports', icon: BarChart3, group: 'Sales & Finance' },
  { label: 'Inventory', href: '/inventory', icon: Package, group: 'Inventory & Service' },
  { label: 'Commissions', href: '/commissions', icon: Banknote, group: 'Inventory & Service' },
  { label: 'Staff', href: '/staff', icon: Users, group: 'People' },
];

export const NAV_GROUPS = ['Operations', 'Sales & Finance', 'Inventory & Service', 'People'];
