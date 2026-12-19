'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Banknote,
  Building2,
  Car,
  ChefHat,
  Coffee,
  LayoutDashboard,
  ShieldCheck,
  Store,
  UserCog,
  Wallet,
} from 'lucide-react';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

const POS_MODULES = [
  {
    title: 'Lounge POS',
    description: 'Order entry, kitchen routing, bill recall, M-Pesa ref capture, and thermal receipt printing.',
    href: '/pos/lounge',
    icon: Coffee,
    badge: 'Live POS',
  },
  {
    title: 'Car Wash POS',
    description: 'Vehicle & carpet service entry, attendant assignment, job tracking, and thermal receipts.',
    href: '/pos/carwash',
    icon: Car,
    badge: 'Live POS',
  },
  {
    title: 'Retail Shop POS',
    description: 'Local-session retail checkout & receipt printing with live Supabase inventory/order feeds removed.',
    href: '/pos/store',
    icon: Store,
    badge: 'Receipt Mode',
  },
];

const RESTORED_MODULES = [
  {
    title: 'Kitchen Board',
    description: 'Track incoming food orders, prep progress, completion history, and wait times.',
    href: '/kds',
    icon: ChefHat,
    group: 'Operations',
  },
  {
    title: 'Attendant Commissions',
    description: 'Rule-based commission calculator, reconciliation review, and duplicate-entry protection.',
    href: '/commissions',
    icon: Banknote,
    group: 'Car Wash',
  },
  {
    title: 'Staff Payroll',
    description: 'Role-protected salary components, advances, deductions, and period summaries.',
    href: '/payroll',
    icon: Wallet,
    group: 'Sales & Finance',
  },
  {
    title: 'Access Matrix',
    description: 'Role defaults, feature-level overrides, staff approvals, suspension, and audit history.',
    href: '/access-matrix',
    icon: ShieldCheck,
    group: 'Administration',
  },
  {
    title: 'Branches & Locations',
    description: 'Manage branch records, primary branch settings, locations, and coordinates.',
    href: '/branches',
    icon: Building2,
    group: 'Administration',
  },
  {
    title: 'Profile Settings',
    description: 'Update profile details, review assigned role/departments, password, and staff PIN.',
    href: '/settings',
    icon: UserCog,
    group: 'Account',
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations Hub"
        title="Urban Auto Express"
        description="Unified workspace for POS operations, thermal receipt printing, restored business modules, and secure staff administration."
        icon={LayoutDashboard}
        dark
        actions={
          <Link
            href="/pos/carwash"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#EA580C]"
          >
            Open Car Wash POS <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard
          icon={ShieldCheck}
          label="Supabase Feed Policy"
          value="Isolated"
          sub="Live business record queries removed from dashboard"
          accent
        />
        <LightStatCard
          icon={Coffee}
          label="POS Terminals"
          value="3 Active"
          sub="Lounge, Car Wash & Retail with thermal printing"
        />
        <DarkStatCard
          icon={ChefHat}
          label="Restored Modules"
          value="5 Live"
          sub="KDS, Commissions, Payroll, Matrix & Branches"
        />
        <LightStatCard
          icon={UserCog}
          label="Staff Auth"
          value="Upgraded"
          sub="Role requests, approvals & hashed PIN sign-in"
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-500">
            Point of Sale Terminals
          </h2>
          <span className="text-xs text-zinc-400">58mm / 80mm thermal receipts enabled</span>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {POS_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl border border-[#FFEDD5] bg-gradient-to-br from-[#FFF9F2] to-white p-5 text-zinc-900 shadow-sm transition hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF6A00] text-white shadow-sm shadow-orange-200">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-[#FED7AA] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
                    {mod.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-zinc-900 group-hover:text-[#FF6A00]">
                  {mod.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5 text-zinc-600">{mod.description}</p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF6A00]">
                  Launch terminal <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-500">
            Restored Business Modules
          </h2>
          <span className="text-xs text-zinc-400">Authorised workflows & administration</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {RESTORED_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FF6A00] hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#FF6A00] transition group-hover:bg-[#FF6A00] group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {mod.group}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-zinc-900 group-hover:text-[#FF6A00]">
                  {mod.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-zinc-500">{mod.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-400">Data Integrity Notice</p>
        <p className="mt-1.5 text-sm leading-6 text-zinc-600">
          Automatic live Supabase fetching of business performance, sales transactions, financial summaries, date-filtered reports, inventory/services, raw commission dumps, and staff listings has been removed from this frontend. All historical records remain safely preserved in the database.
        </p>
      </div>
    </div>
  );
}
