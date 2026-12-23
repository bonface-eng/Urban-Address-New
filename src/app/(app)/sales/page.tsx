'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ClipboardList, Printer, RefreshCcw, Search } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { formatActiveFilterSummary, getPeriodBounds } from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { useAdminPeriodAccess } from '@/lib/use-admin-period-access';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { buildReceiptFromOrder, type StoredOrderLike } from '@/lib/receipt-builder';
import type { ReceiptData } from '@/lib/receipt-utils';
import { ReceiptDialog } from '@/components/pos/receipt-dialog';
import { DailyXReportButton } from '@/components/pos/daily-x-report-button';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type OrderRow = StoredOrderLike & {
  id: string;
  type: string;
  status: string;
  total: number | null;
  discount: number | null;
  payment_method: string | null;
  cashier_name: string | null;
  customer_name: string | null;
  timestamp_ms: number | null;
  created_at: string | null;
  department: string | null;
};

const PAGE_SIZE = 25;

export default function SalesPage() {
  const supabase = getSupabaseBrowserClient();
  const { isAdmin, resolved: roleResolved } = useAdminPeriodAccess();
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'TODAY',
    defaultStation: 'ALL',
  });
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  function openReceipt(order: OrderRow) {
    try {
      const data = buildReceiptFromOrder(order, { isReprint: order.status === 'PAID' });
      setActiveReceipt(data);
      setReceiptOpen(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load this receipt. Please try again.", 'SALES_RECEIPT'));
    }
  }

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bounds = getPeriodBounds(period);
      let query = supabase
        .from('orders')
        .select('id,type,job_type,status,total,discount,tax,tip,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_name,attendant_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,timestamp_ms,created_at,department,items')
        .order('timestamp_ms', { ascending: false })
        .limit(2000);
      if (bounds.startMs !== null) query = query.gte('timestamp_ms', bounds.startMs);
      if (bounds.endMs !== null) query = query.lte('timestamp_ms', bounds.endMs);
      if (station !== 'ALL') query = query.eq('type', station);
      if (status !== 'ALL') query = query.eq('status', status);

      const { data, error: fetchErr } = await query;
      if (fetchErr) throw fetchErr;
      setRows((data || []) as OrderRow[]);
      setPage(1);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load sales history right now. Please try again.", 'SALES_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, period, station, status]);

  useEffect(() => {
    if (!hydrated || !roleResolved) return;
    if (!isAdmin && period !== 'TODAY') {
      setPeriod('TODAY');
      return;
    }
    loadSales();
  }, [loadSales, hydrated, roleResolved, isAdmin, period, setPeriod]);

  useRealtimeTable({ table: 'orders', enabled: hydrated && roleResolved && (isAdmin || period === 'TODAY'), onChange: loadSales, onRefetch: loadSales });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (term) {
        const hay = `${r.id} ${r.customer_name || ''} ${r.cashier_name || ''} ${r.payment_method || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [rows, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const totals = useMemo(() => {
    const paid = filtered.filter((r) => r.status === 'PAID');
    return {
      count: filtered.length,
      paidCount: paid.length,
      revenue: paid.reduce((s, r) => s + num(r.total), 0),
    };
  }, [filtered]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Sales & Finance · ${filterSummary}`}
        title="Sales History"
        description={`Showing ${filterSummary} across completed, held, and refunded sales (Africa/Nairobi time).`}
        icon={ClipboardList}
        dark
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DailyXReportButton period={period} station={station} />
            <button
            type="button"
            onClick={loadSales}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C] disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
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
          <button type="button" onClick={loadSales} className="font-bold underline">Try again</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <LightStatCard icon={ClipboardList} label="Matching Sales" value={String(totals.count)} sub="Across selected filters" />
        <LightStatCard icon={ClipboardList} label="Paid Sales" value={String(totals.paidCount)} sub="Completed payments" />
        <DarkStatCard icon={ClipboardList} label="Paid Revenue" value={fmtKES(totals.revenue)} sub="Total from matching paid sales" accent />
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-zinc-900">Sales Records</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                placeholder="Search receipt, customer, staff..."
                className="h-11 w-64 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FF6A00] focus:ring-2 focus:ring-[#FF6A00]/20"
              />
            </div>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
            >
              <option value="ALL">All statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="VOIDED">Voided</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Date & Time</th>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Payment</th>
                <th className="px-5 py-3">Cashier</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-sm text-zinc-500">Loading sales history…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-sm text-zinc-500">{MESSAGES.emptySales}</td></tr>
              ) : (
                visible.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/60">
                    <td className="px-5 py-3 whitespace-nowrap text-zinc-600">{fmtDate(num(r.timestamp_ms) || r.created_at)}</td>
                    <td className="px-5 py-3 font-mono text-xs text-zinc-500">{r.id.slice(0, 8).toUpperCase()}</td>
                    <td className="px-5 py-3"><span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">{r.type}</span></td>
                    <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-5 py-3 text-zinc-600">{r.payment_method || '—'}</td>
                    <td className="px-5 py-3 text-zinc-600">{r.cashier_name || '—'}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(num(r.total))}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openReceipt(r)}
                        aria-label={`View receipt for order #${r.id.slice(0, 8).toUpperCase()}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#FED7AA] bg-white px-2.5 text-xs font-bold text-[#C2410C] transition hover:bg-[#FFF7ED]"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#FF6A00]" /> Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          <span>Showing {visible.length} of {filtered.length} matching records (page {safePage} of {totalPages})</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <ReceiptDialog
        data={activeReceipt}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
    CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    VOIDED: 'bg-red-50 text-red-700 border-red-200',
    REFUNDED: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles[status] || 'border-zinc-200 bg-zinc-100 text-zinc-600'}`}>
      {status}
    </span>
  );
}
