'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  ChevronDown,
  ChevronUp,
  Coins,
  Download,
  Edit2,
  Info,
  Plus,
  Printer,
  RefreshCcw,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { buildCommissionEventKey, calculateCarwashCommissions } from '@/lib/carwash-commission';
import {
  buildCommissionsCsv,
  type AttendantSummaryRow,
  type CommissionsSummaryResult,
} from '@/lib/commissions-engine';
import {
  formatActiveFilterSummary,
  periodToSlug,
  stationToSlug,
} from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { useAdminPeriodAccess } from '@/lib/use-admin-period-access';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { PayslipDialog } from '@/components/commissions/payslip-dialog';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { PageHeader } from '@/components/ui/page-header';

type ApiSummaryResponse = CommissionsSummaryResult & {
  period: string;
  station: string;
  periodLabel: string;
  scope: 'ALL' | 'SELF';
  canManageStaff: boolean;
  warnings?: string[];
  error?: string;
};

type CalcLine = {
  id: string;
  serviceName: string;
  price: number;
  quantity: number;
  ratePercent: number;
};

const DEFAULT_LINES: CalcLine[] = [
  { id: 'svc-1', serviceName: 'Full Exterior & Interior Wash', price: 600, quantity: 1, ratePercent: 30 },
];

export default function AttendantCommissionsPage() {
  const { isAdmin, resolved: roleResolved } = useAdminPeriodAccess();
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'TODAY',
    defaultStation: 'ALL',
  });
  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  const [data, setData] = useState<ApiSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Payslip dialog state
  const [payslipOpen, setPayslipOpen] = useState(false);
  const [payslipMode, setPayslipMode] = useState<'SINGLE' | 'ALL'>('SINGLE');
  const [payslipSlips, setPayslipSlips] = useState<AttendantSummaryRow[]>([]);

  // Collapsible commission calculator
  const [showCalc, setShowCalc] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [lines, setLines] = useState<CalcLine[]>(DEFAULT_LINES);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        period: periodToSlug(period),
        station: stationToSlug(station),
      });
      const res = await fetch(`/api/commissions/summary?${qs.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const body = (await res.json().catch(() => null)) as ApiSummaryResponse | null;
      if (!res.ok || !body) {
        throw new Error(body?.error || "We couldn't load commission records right now. Please try again.");
      }
      setData(body);
    } catch (err) {
      setError(
        friendlyError(
          err,
          "We couldn't load commission records right now. Please try again.",
          'COMMISSIONS_SUMMARY',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [period, station]);

  useEffect(() => {
    if (!hydrated || !roleResolved) return;
    if (!isAdmin && period !== 'TODAY') {
      setPeriod('TODAY');
      return;
    }
    loadSummary();
  }, [loadSummary, hydrated, roleResolved, isAdmin, period, setPeriod]);

  useRealtimeTable({ table: 'carwash_commission_ledger', enabled: hydrated && roleResolved && (isAdmin || period === 'TODAY'), onChange: loadSummary, onRefetch: loadSummary });
  useRealtimeTable({ table: 'carwash_jobs', enabled: hydrated && roleResolved && (isAdmin || period === 'TODAY'), onChange: loadSummary, onRefetch: loadSummary });

  const filteredRows = useMemo(() => {
    const list = data?.rows || [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter((r) =>
      `${r.displayName} ${r.email} ${r.accountStatus}`.toLowerCase().includes(term),
    );
  }, [data?.rows, search]);

  const kpis = useMemo(() => {
    if (!data) {
      return { revenue: 0, payVolume: 0, staffCount: 0, pendingReview: 0 };
    }
    const revenue = filteredRows.reduce((s, r) => s + r.revenue, 0);
    const payVolume = filteredRows.reduce((s, r) => s + r.totalPay, 0);
    const pendingReview = filteredRows.reduce((s, r) => s + r.pendingReviewCount, 0);
    return {
      revenue,
      payVolume,
      staffCount: filteredRows.length,
      pendingReview,
    };
  }, [data, filteredRows]);

  const canManage = Boolean(data?.canManageStaff);
  const periodLabel = data?.periodLabel || filterSummary;

  function openSinglePayslip(row: AttendantSummaryRow) {
    setNotice(null);
    if (row.jobCount === 0 && row.totalPay === 0) {
      setNotice(`${row.displayName} has no completed work or earnings for ${periodLabel}.`);
      return;
    }
    setPayslipMode('SINGLE');
    setPayslipSlips([row]);
    setPayslipOpen(true);
  }

  function handlePrintAll() {
    setNotice(null);
    const activeSlips = filteredRows.filter((r) => r.jobCount > 0 || r.totalPay > 0 || r.details.length > 0);
    if (activeSlips.length === 0) {
      setNotice(`No commissions earned for ${filterSummary}.`);
      return;
    }
    setPayslipMode('ALL');
    setPayslipSlips(activeSlips);
    setPayslipOpen(true);
  }

  function handleExportCsv() {
    setNotice(null);
    if (filteredRows.length === 0) {
      setNotice('Nothing to export for the current filters.');
      return;
    }
    const csv = buildCommissionsCsv(filteredRows, periodLabel);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendant-commissions-${periodToSlug(period)}-${stationToSlug(station)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice('Export saved.');
  }

  // Calculator helpers
  const grossTotal = useMemo(
    () => lines.reduce((sum, l) => sum + Math.max(0, num(l.price)) * Math.max(0, num(l.quantity, 1)), 0),
    [lines],
  );
  const effectivePaid = amountPaid.trim() === '' ? grossTotal : Math.max(0, num(amountPaid));
  const calculation = useMemo(
    () =>
      calculateCarwashCommissions(
        lines.map((l) => ({
          lineItemId: l.id,
          serviceName: l.serviceName,
          price: num(l.price),
          quantity: num(l.quantity, 1),
          ratePercent: num(l.ratePercent),
        })),
        effectivePaid,
      ),
    [lines, effectivePaid],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Car Wash · Attendant Commissions · ${filterSummary}`}
        title="Attendant Commissions"
        description={
          data?.scope === 'SELF'
            ? `Your personal earnings and job breakdown for ${filterSummary} (Africa/Nairobi time).`
            : `Attendant performance, attendant commissions, tips, and printable pay slips for ${filterSummary} (Africa/Nairobi time).`
        }
        icon={Banknote}
        dark
        actions={
          <button
            type="button"
            onClick={loadSummary}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED] disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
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
          <button type="button" onClick={loadSummary} className="font-bold underline">Try again</button>
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 text-sm text-[#C2410C]">
          {notice}
        </div>
      )}

      {data?.warnings && data.warnings.length > 0 && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {data.warnings.join(' ')}
        </div>
      )}

      {data?.mismatchNote && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{data.mismatchNote}</span>
        </div>
      )}

      {/* 4 KPI cards matching the reference screenshot, with explicit tooltips */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          title="Revenue"
          value={loading ? '…' : fmtKES(kpis.revenue)}
          icon={TrendingUp}
          tooltip={`Sum of completed car wash service prices during ${filterSummary}. Excludes pending or cancelled jobs.`}
        />
        <KpiCard
          title="Pay Volume"
          value={loading ? '…' : fmtKES(kpis.payVolume)}
          icon={Coins}
          accentColor="text-emerald-700"
          tooltip={`Total earned pay (posted commissions + tips on completed jobs) for ${filterSummary}.`}
        />
        <KpiCard
          title="Staff Count"
          value={loading ? '…' : String(kpis.staffCount)}
          icon={Users}
          tooltip={
            data?.scope === 'SELF'
              ? 'Showing your own account only.'
              : `Number of attendants matching the active search and ${filterSummary} filter.`
          }
        />
        <KpiCard
          title="Status"
          value={kpis.pendingReview > 0 ? `${kpis.pendingReview} REVIEW` : 'REAL-TIME'}
          icon={ShieldCheck}
          accentColor="text-[#FF6A00]"
          tooltip={
            kpis.pendingReview > 0
              ? `${kpis.pendingReview} commission entries are waiting for review and excluded from totals.`
              : 'All displayed earnings come from posted records and completed jobs.'
          }
        />
      </div>

      {/* Toolbar matching screenshot: Search staff, PRINT ALL, EXPORT, ADD STAFF */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff..."
            aria-label="Search staff"
            className="h-11 w-full rounded-xl border border-zinc-200 bg-[#FAF9F7] pl-10 pr-3 text-sm font-medium text-zinc-900 outline-none focus:border-[#FF6A00] focus:bg-white focus:ring-2 focus:ring-[#FF6A00]/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={handlePrintAll}
            disabled={loading || filteredRows.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-800 hover:bg-[#FFF7ED] hover:text-[#C2410C] disabled:opacity-50"
          >
            <Printer className="h-4 w-4 text-[#FF6A00]" /> Print All
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredRows.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-800 hover:bg-[#FFF7ED] hover:text-[#C2410C] disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export
          </button>
          {canManage && (
            <Link
              href="/staff"
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-zinc-800 sm:col-span-1"
            >
              <Plus className="h-4 w-4 text-[#FF6A00]" /> Add Staff
            </Link>
          )}
        </div>
      </div>

      {/* Mobile card list (<1024px) */}
      <div className="space-y-3 lg:hidden">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))
        ) : filteredRows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-12 text-center text-sm text-zinc-500">
            {station !== 'ALL' && station !== 'CARWASH'
              ? 'Attendant commissions apply to Car Wash attendants. Switch station to All or Car Wash.'
              : MESSAGES.emptyCommissions}
          </div>
        ) : (
          filteredRows.map((row) => {
            const isExpanded = expandedId === row.attendantId;
            return (
              <div key={row.attendantId} className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] text-sm font-black uppercase text-[#FF6A00]">
                    {row.displayName.charAt(0) || '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-zinc-900">{row.displayName}</p>
                    <p className="truncate text-xs text-zinc-500">{row.email || 'No email listed'}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-700">
                    {row.jobCount} jobs
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-zinc-100 py-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">Commission</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-zinc-800">{fmtKES(row.commission)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">Tips</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-zinc-800">{fmtKES(row.tips)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-zinc-400">Total Pay</p>
                    <p className="mt-0.5 font-bold tabular-nums text-emerald-700">{fmtKES(row.totalPay)}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openSinglePayslip(row)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FED7AA] bg-white px-3 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#FF6A00]" /> Pay Slip
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : row.attendantId)}
                    aria-expanded={isExpanded}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    Breakdown
                  </button>
                </div>

                {isExpanded && <EarningsBreakdown row={row} />}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop table (>=1024px) matching reference screenshot */}
      <div className="hidden overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm lg:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-6 py-4">Staff Member</th>
                <th className="px-4 py-4 text-right">Commission</th>
                <th className="px-4 py-4 text-right">Tips</th>
                <th className="px-4 py-4 text-right">Total Pay</th>
                <th className="px-4 py-4 text-center">Jobs</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                    Loading attendant commissions…
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                    {station !== 'ALL' && station !== 'CARWASH'
                      ? 'Commissions apply to Car Wash attendants. Switch station to All or Car Wash.'
                      : MESSAGES.emptyCommissions}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isExpanded = expandedId === row.attendantId;
                  return (
                    <Fragment key={row.attendantId}>
                      <tr className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3.5">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : row.attendantId)}
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Hide' : 'Show'} how ${row.displayName} earned this`}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-[#FF6A00] hover:text-[#FF6A00]"
                            >
                              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] text-sm font-black uppercase text-[#FF6A00]">
                              {row.displayName.charAt(0) || '?'}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-bold uppercase text-zinc-900">{row.displayName}</p>
                              <p className="truncate text-[11px] font-medium text-zinc-500">{row.email || '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-semibold tabular-nums text-zinc-700">
                          {fmtKES(row.commission)}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold tabular-nums text-zinc-700">
                          {fmtKES(row.tips)}
                        </td>
                        <td className="px-4 py-4 text-right text-base font-bold tabular-nums text-emerald-700">
                          {fmtKES(row.totalPay)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className="inline-flex min-w-[2.25rem] items-center justify-center rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-bold tabular-nums text-zinc-700">
                            {row.jobCount}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openSinglePayslip(row)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-white px-3.5 text-[11px] font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
                            >
                              <Printer className="h-3.5 w-3.5 text-[#FF6A00]" /> Pay Slip
                            </button>
                            {canManage && (
                              <>
                                <Link
                                  href="/staff"
                                  title="Edit staff member in Staff Directory"
                                  aria-label={`Edit ${row.displayName} in Staff Directory`}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:border-[#FF6A00] hover:bg-[#FFF7ED] hover:text-[#C2410C]"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Link>
                                <Link
                                  href="/staff"
                                  title="Deactivate staff member in Staff Directory"
                                  aria-label={`Manage status for ${row.displayName} in Staff Directory`}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="border-b border-zinc-200 bg-[#FAF9F7]">
                          <td colSpan={6} className="px-6 py-4">
                            <EarningsBreakdown row={row} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && (
        {/* Collapsible Attendant Commission Rules Calculator */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            aria-expanded={showCalc}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FFF9F2]"
          >
            <div className="flex items-center gap-2.5">
              <Calculator className="h-4 w-4 text-[#FF6A00]" />
              <div>
                <p className="text-sm font-bold text-zinc-900">Attendant Commission Rule Calculator</p>
                <p className="text-xs text-zinc-500">Preview proportional commission payouts and unique line keys without changing records.</p>
              </div>
            </div>
            {showCalc ? <ChevronUp className="h-4 w-4 text-zinc-500" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
          </button>
  
          {showCalc && (
            <div className="border-t border-zinc-100 p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Order Reference
                    <input
                      value={ticketId}
                      onChange={(e) => setTicketId(e.target.value)}
                      placeholder="e.g. ORD-2026-001"
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Amount Paid (KES — blank uses full total)
                    <input
                      type="number"
                      min={0}
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      placeholder={String(grossTotal)}
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { id: `svc-${Date.now()}`, serviceName: '', price: 0, quantity: 1, ratePercent: 30 },
                    ])
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Service Line
                </button>
              </div>
  
              <div className="mt-4 space-y-3">
                {lines.map((line, idx) => {
                  const calc = calculation.lines[idx];
                  return (
                    <div key={line.id} className="grid gap-3 rounded-xl border border-zinc-200 bg-[#FAF9F7] p-3 lg:grid-cols-[1.6fr_110px_80px_90px_140px_44px] lg:items-end">
                      <label className="block text-[11px] font-semibold text-zinc-600">
                        Service Name
                        <input
                          value={line.serviceName}
                          onChange={(e) => setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, serviceName: e.target.value } : l)))}
                          className="mt-1 h-10 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-zinc-600">
                        Price (KES)
                        <input
                          type="number"
                          min={0}
                          value={line.price}
                          onChange={(e) => setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, price: num(e.target.value) } : l)))}
                          className="mt-1 h-10 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-zinc-600">
                        Qty
                        <input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) => setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, quantity: Math.max(1, num(e.target.value, 1)) } : l)))}
                          className="mt-1 h-10 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold text-zinc-600">
                        Rate (%)
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={line.ratePercent}
                          onChange={(e) => setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, ratePercent: Math.min(100, Math.max(0, num(e.target.value))) } : l)))}
                          className="mt-1 h-10 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                        />
                      </label>
                      <div className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">Commission</p>
                        <p className="font-mono text-sm font-bold text-[#FF6A00]">{fmtKES(calc?.commissionAmount || 0)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== line.id) : prev))}
                        aria-label="Remove line"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-300 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      {ticketId.trim() && (
                        <p className="text-[11px] text-zinc-500 lg:col-span-6">
                          Line key: <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-800">{buildCommissionEventKey(ticketId, line.id, 'EARNED')}</code> · Eligible base: <strong>{fmtKES(calc?.baseAmount || 0)}</strong>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
  
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] px-4 py-3 text-xs">
                <span className="text-zinc-600">Simulated Gross: <strong className="text-zinc-900">{fmtKES(grossTotal)}</strong> · Paid Base: <strong className="text-zinc-900">{fmtKES(Math.min(effectivePaid, grossTotal))}</strong></span>
                <span className="font-bold text-[#FF6A00]">Total Commission: {fmtKES(calculation.total)}</span>
              </div>
            </div>
          )}
        </section>
  
      )}

      <PayslipDialog
        open={payslipOpen}
        slips={payslipSlips}
        periodLabel={periodLabel}
        mode={payslipMode}
        onClose={() => setPayslipOpen(false)}
      />
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon: Icon,
  tooltip,
  accentColor = 'text-zinc-900',
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  tooltip: string;
  accentColor?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className={`h-4 w-4 shrink-0 ${accentColor}`} />
          <p className="truncate text-[11px] font-bold uppercase tracking-wider text-zinc-500">{title}</p>
        </div>
        <span title={tooltip} aria-label={tooltip} className="inline-flex h-6 w-6 shrink-0 cursor-help items-center justify-center rounded-full text-zinc-400 hover:bg-[#FFF7ED] hover:text-[#FF6A00]">
          <Info className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className={`mt-2.5 break-words text-xl font-black tracking-tight tabular-nums sm:text-2xl ${accentColor}`}>
        {value}
      </p>
    </div>
  );
}

function EarningsBreakdown({ row }: { row: AttendantSummaryRow }) {
  const detailCommSum = row.details.reduce((s, d) => s + d.commissionEarned, 0);
  const detailTipSum = row.details.reduce((s, d) => s + d.tipEarned, 0);

  return (
    <div className="mt-3 rounded-xl border border-[#FFEDD5] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#C2410C]">
          How this was earned — {row.displayName}
        </h4>
        <span className="text-[11px] text-zinc-500">{row.details.length} line item(s)</span>
      </div>
      {row.details.length === 0 ? (
        <p className="py-4 text-center text-xs text-zinc-500">No qualifying commission or tip entries for this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="py-2 pr-3">Date & Time</th>
                <th className="py-2 pr-3">Plate</th>
                <th className="py-2 pr-3">Vehicle</th>
                <th className="py-2 pr-3">Service</th>
                <th className="py-2 pr-3 text-right">Price</th>
                <th className="py-2 pr-3 text-right">Rate</th>
                <th className="py-2 pr-3 text-right">Commission</th>
                <th className="py-2 text-right">Tip</th>
              </tr>
            </thead>
            <tbody>
              {row.details.map((d) => (
                <tr key={d.key} className="border-b border-zinc-50 last:border-0">
                  <td className="whitespace-nowrap py-2 pr-3 text-zinc-600">{d.dateMs ? fmtDate(d.dateMs) : '—'}</td>
                  <td className="py-2 pr-3 font-mono text-zinc-700">{d.plate || '—'}</td>
                  <td className="py-2 pr-3 text-zinc-600">{d.vehicleType}</td>
                  <td className="py-2 pr-3 font-medium text-zinc-900">{d.serviceName}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-700">{fmtKES(d.servicePrice)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{d.ratePercent != null ? `${d.ratePercent}%` : '—'}</td>
                  <td className={`py-2 pr-3 text-right font-semibold tabular-nums ${d.commissionEarned < 0 ? 'text-red-600' : 'text-zinc-900'}`}>
                    {d.commissionEarned !== 0 ? fmtKES(d.commissionEarned) : '—'}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums text-emerald-700">
                    {d.tipEarned > 0 ? fmtKES(d.tipEarned) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-zinc-200 bg-[#FFF9F2] font-bold">
                <td colSpan={6} className="py-2 pr-3 text-right text-[11px] uppercase tracking-wider text-zinc-600">
                  Reconciled Sum (Total Pay {fmtKES(detailCommSum + detailTipSum)})
                </td>
                <td className="py-2 pr-3 text-right tabular-nums text-zinc-900">{fmtKES(detailCommSum)}</td>
                <td className="py-2 text-right tabular-nums text-emerald-700">{fmtKES(detailTipSum)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
