'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, RefreshCcw, Search, ShieldCheck, Users } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { formatActiveFilterSummary, matchesStation } from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type ProfileRow = {
  id: string;
  display_name: string | null;
  email: string;
  role: string;
  status: string | null;
  account_type: string;
  phone_number: string | null;
  assigned_units: string[] | null;
  approval_status: string | null;
  disabled: boolean | null;
};

const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'SUPERVISOR', 'CASHIER', 'STOREKEEPER', 'ATTENDANT', 'KITCHEN', 'SUPER_ADMIN']);
const PAGE_SIZE = 25;

export default function StaffPage() {
  const supabase = getSupabaseBrowserClient();
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'ALL_TIME',
    defaultStation: 'ALL',
  });
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from('profiles')
        .select('id,display_name,email,role,status,account_type,phone_number,assigned_units,approval_status,disabled')
        .order('display_name', { ascending: true })
        .limit(1000);
      if (station !== 'ALL') query = query.contains('assigned_units', [station]);

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      const staffOnly = ((data || []) as ProfileRow[]).filter(
        (r) =>
          (r.account_type !== 'CLIENT' || STAFF_ROLES.has(String(r.role || '').toUpperCase())) &&
          matchesStation(r.assigned_units, station)
      );
      setRows(staffOnly);
      setPage(1);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load the staff directory right now. Please try again.", 'STAFF_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, station]);

  useEffect(() => {
    if (!hydrated) return;
    loadStaff();
  }, [loadStaff, hydrated]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => !term || `${r.display_name || ''} ${r.email} ${r.role} ${r.phone_number || ''}`.toLowerCase().includes(term));
  }, [rows, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const counts = useMemo(() => {
    const byRole: Record<string, number> = {};
    for (const r of rows) {
      const role = String(r.role || '').toUpperCase();
      byRole[role] = (byRole[role] || 0) + 1;
    }
    return byRole;
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`People & Admin · ${filterSummary}`}
        title="Staff Directory"
        description={`Team members, roles, assigned departments, and account status (${station === 'ALL' ? 'All Stations' : station}).`}
        icon={Users}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadStaff}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
            >
              <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <Link
              href="/access-matrix"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]"
            >
              <ShieldCheck className="h-4 w-4" /> Manage Access
            </Link>
          </div>
        }
      />

      <PeriodStationBar
        period={period}
        station={station}
        onPeriodChange={setPeriod}
        onStationChange={setStation}
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadStaff} className="font-bold underline">Try again</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard icon={Users} label="Total Staff" value={String(rows.length)} accent />
        <LightStatCard icon={Users} label="Attendants" value={String(counts.ATTENDANT || 0)} />
        <LightStatCard icon={Users} label="Cashiers" value={String(counts.CASHIER || 0)} />
        <LightStatCard icon={Users} label="Management" value={String((counts.ADMIN || 0) + (counts.SUPER_ADMIN || 0) + (counts.MANAGER || 0))} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-zinc-900">Team Members</h2>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search name, email, role..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FF6A00]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Departments</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-zinc-500">Loading team members…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-zinc-500">{MESSAGES.emptyStaff}</td></tr>
              ) : (
                visible.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-zinc-900">{r.display_name || 'Team Member'}</p>
                      {r.phone_number && <p className="text-[11px] text-zinc-400">{r.phone_number}</p>}
                    </td>
                    <td className="px-5 py-3 text-zinc-600">{r.email}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                        {r.role}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">{r.assigned_units?.length ? r.assigned_units.join(', ') : '—'}</td>
                    <td className="px-5 py-3">
                      {r.disabled ? (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">Suspended</span>
                      ) : r.approval_status === 'pending' ? (
                        <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">Pending</span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Active</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          <span>Showing {visible.length} of {filtered.length} team members (page {safePage} of {totalPages})</span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
