'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  RefreshCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { fmtKES, num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { formatActiveFilterSummary, stationToSlug } from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { StaffEditDialog, type StaffProfileItem } from '@/components/staff/staff-edit-dialog';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

const PAGE_SIZE = 25;

export default function StaffPage() {
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'ALL_TIME',
    defaultStation: 'ALL',
  });
  const [rows, setRows] = useState<StaffProfileItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [actorId, setActorId] = useState<string>('');
  const [payFieldsAvailable, setPayFieldsAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  // Edit & Deactivate dialogs
  const [editingMember, setEditingMember] = useState<StaffProfileItem | null>(null);
  const [deactivating, setDeactivating] = useState<StaffProfileItem | null>(null);
  const [deactivateReason, setDeactivateReason] = useState('');
  const [deactivateBusy, setDeactivateBusy] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);
  const [mustDeactivateOnly, setMustDeactivateOnly] = useState(false);

  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ station: stationToSlug(station) });
      const res = await fetch(`/api/admin/staff/list?${qs.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const body = (await res.json().catch(() => null)) as {
        rows?: StaffProfileItem[];
        isAdmin?: boolean;
        actorId?: string;
        payFieldsAvailable?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !body?.rows) {
        throw new Error(body?.error || "We couldn't load the staff directory right now. Please try again.");
      }
      setRows(body.rows);
      setIsAdmin(Boolean(body.isAdmin));
      setActorId(body.actorId || '');
      setPayFieldsAvailable(Boolean(body.payFieldsAvailable));
      setPage(1);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load the staff directory right now. Please try again.", 'STAFF_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [station]);

  useEffect(() => {
    if (!hydrated) return;
    loadStaff();
  }, [loadStaff, hydrated]);

  useRealtimeTable({ table: 'profiles', enabled: hydrated, onChange: loadStaff, onRefetch: loadStaff });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        !term ||
        `${r.display_name || ''} ${r.email} ${r.role} ${r.phone_number || ''}`.toLowerCase().includes(term),
    );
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

  async function runDeactivate(mode: 'DEACTIVATE' | 'DELETE') {
    if (!deactivating || deactivateBusy) return;
    setDeactivateBusy(true);
    setDeactivateError(null);
    try {
      const res = await fetch('/api/admin/staff/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: deactivating.id,
          mode,
          reason: deactivateReason.trim(),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        error?: string;
        mustDeactivate?: boolean;
      } | null;
      if (!res.ok) {
        setDeactivateError(body?.error || MESSAGES.saveFailed);
        if (body?.mustDeactivate) setMustDeactivateOnly(true);
        return;
      }
      setNotice(body?.message || MESSAGES.staffDeactivated);
      setDeactivating(null);
      setDeactivateReason('');
      setMustDeactivateOnly(false);
      await loadStaff();
    } catch {
      setDeactivateError(MESSAGES.network);
    } finally {
      setDeactivateBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`People & Admin · ${filterSummary}`}
        title="Staff Directory"
        description={
          isAdmin
            ? `Manage team members, roles, pay settings, and account status (${station === 'ALL' ? 'All Stations' : station}).`
            : `View team members, roles, and assigned departments (${station === 'ALL' ? 'All Stations' : station}).`
        }
        icon={Users}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadStaff}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-accent/40 bg-card px-4 text-xs font-bold uppercase tracking-wider text-primary hover:bg-accent/20"
            >
              <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            {isAdmin && (
              <Link
                href="/access-matrix"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90"
              >
                <ShieldCheck className="h-4 w-4" /> Manage Access
              </Link>
            )}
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

      {notice && (
        <div role="status" className="rounded-xl border border-accent/40 bg-accent/20 px-4 py-3 text-sm text-primary">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard icon={Users} label="Total Staff" value={String(rows.length)} accent />
        <LightStatCard icon={Users} label="Attendants" value={String(counts.ATTENDANT || 0)} />
        <LightStatCard icon={Users} label="Cashiers" value={String(counts.CASHIER || 0)} />
        <LightStatCard icon={Users} label="Management" value={String((counts.ADMIN || 0) + (counts.SUPER_ADMIN || 0) + (counts.MANAGER || 0))} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-foreground">Team Members</h2>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search name, email, role..."
              className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-background text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Departments</th>
                {isAdmin && <th className="px-4 py-3 text-right">Base Salary</th>}
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={isAdmin ? 7 : 5} className="px-5 py-10 text-center text-muted-foreground">Loading team members…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan={isAdmin ? 7 : 5} className="px-5 py-10 text-center text-muted-foreground">{MESSAGES.emptyStaff}</td></tr>
              ) : (
                visible.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-secondary/50">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-foreground">{r.display_name || 'Team Member'}</p>
                      {r.phone_number && <p className="text-[11px] text-muted-foreground">{r.phone_number}</p>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                        {r.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.assigned_units?.length ? r.assigned_units.join(', ') : '—'}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">
                        {r.base_salary != null && num(r.base_salary) > 0 ? fmtKES(num(r.base_salary)) : '—'}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      {r.disabled ? (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">Suspended</span>
                      ) : r.approval_status === 'pending' ? (
                        <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-bold text-primary">Pending</span>
                      ) : r.approval_status === 'rejected' ? (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">Rejected</span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Active</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => { setNotice(null); setEditingMember(r); }}
                            aria-label={`Edit ${r.display_name || r.email}`}
                            title={`Edit ${r.display_name || r.email}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:border-primary hover:bg-accent/20 hover:text-primary"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={r.id === actorId}
                            onClick={() => {
                              setDeactivateError(null);
                              setDeactivateReason('');
                              setMustDeactivateOnly(false);
                              setDeactivating(r);
                            }}
                            aria-label={r.id === actorId ? "You can't deactivate your own account" : `Deactivate ${r.display_name || r.email}`}
                            title={r.id === actorId ? "You can't deactivate your own account" : `Deactivate or remove ${r.display_name || r.email}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <span>Showing {visible.length} of {filtered.length} team members (page {safePage} of {totalPages})</span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border px-3 font-semibold text-muted-foreground hover:bg-accent/20 disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border px-3 font-semibold text-muted-foreground hover:bg-accent/20 disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <StaffEditDialog
        open={Boolean(editingMember)}
        member={editingMember}
        isSelf={Boolean(editingMember && editingMember.id === actorId)}
        payFieldsAvailable={payFieldsAvailable}
        onClose={() => setEditingMember(null)}
        onSaved={(message) => {
          setEditingMember(null);
          setNotice(message);
          void loadStaff();
        }}
      />

      {deactivating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Deactivate ${deactivating.display_name || deactivating.email}`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !deactivateBusy) setDeactivating(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-accent/40 bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h3 className="text-sm font-bold text-foreground">Deactivate Team Member</h3>
              <button
                type="button"
                disabled={deactivateBusy}
                onClick={() => setDeactivating(null)}
                aria-label="Close deactivate dialog"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <p className="text-sm text-muted-foreground">
                Deactivating <strong>{deactivating.display_name || deactivating.email}</strong> prevents sign-in while keeping past sales, jobs, and commission history intact.
              </p>
              <label className="block text-xs font-semibold text-muted-foreground">
                Reason (optional)
                <input
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  placeholder="e.g. Left the company"
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                />
              </label>
              {deactivateError && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {deactivateError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deactivateBusy}
                  onClick={() => setDeactivating(null)}
                  className="min-h-[44px] rounded-xl border border-border bg-card px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                {!mustDeactivateOnly && (
                  <button
                    type="button"
                    disabled={deactivateBusy}
                    onClick={() => void runDeactivate('DELETE')}
                    className="min-h-[44px] rounded-xl border border-red-200 bg-card px-4 text-xs font-bold uppercase tracking-wider text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Remove (If No History)
                  </button>
                )}
                <button
                  type="button"
                  disabled={deactivateBusy}
                  onClick={() => void runDeactivate('DEACTIVATE')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deactivateBusy && <RefreshCcw className="h-4 w-4 animate-spin" />}
                  Deactivate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
