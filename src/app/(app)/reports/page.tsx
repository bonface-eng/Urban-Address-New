'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileBarChart2, Printer, RefreshCcw } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate, fmtKES, nairobiIsoDate, num } from '@/lib/utils';
import { friendlyError } from '@/lib/messages';
import { buildReceiptFromOrder, type StoredOrderLike } from '@/lib/receipt-builder';
import type { ReceiptData } from '@/lib/receipt-utils';
import { ReceiptDialog } from '@/components/pos/receipt-dialog';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type OrderRow = StoredOrderLike & {
  id: string;
  type: string | null;
  status: string | null;
  total: number | null;
  discount: number | null;
  timestamp_ms: number | null;
  created_at: string | null;
  payment_method: string | null;
  cashier_name: string | null;
  customer_name: string | null;
  department: string | null;
};

type Preset = 'TODAY' | '7D' | '30D' | 'CUSTOM';

const TYPE_LABELS: Record<string, string> = {
  LOUNGE: 'Lounge',
  CARWASH: 'Car Wash',
  STORE: 'Retail Shop',
};

function rangeFor(preset: Preset): { from: string; to: string } {
  const now = new Date();
  const to = nairobiIsoDate(now);
  if (preset === 'TODAY') return { from: to, to };
  const days = preset === '7D' ? 7 : 30;
  const fromDate = new Date(now.getTime() - (days - 1) * 86_400_000);
  return { from: nairobiIsoDate(fromDate), to };
}

export default function ReportsPage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<Preset>('30D');
  const [from, setFrom] = useState(() => rangeFor('30D').from);
  const [to, setTo] = useState(() => rangeFor('30D').to);
  const [type, setType] = useState('ALL');
  const [exporting, setExporting] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  function openReceipt(order: OrderRow) {
    try {
      setActiveReceipt(buildReceiptFromOrder(order, { isReprint: order.status === 'PAID' }));
      setReceiptOpen(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load this receipt. Please try again.", 'REPORTS_RECEIPT'));
    }
  }

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from('orders')
        .select('id,type,job_type,status,total,discount,tax,tip,timestamp_ms,created_at,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_name,attendant_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,department,items')
        .order('timestamp_ms', { ascending: false })
        .limit(5000);
      if (fetchErr) throw fetchErr;
      setOrders((data || []) as OrderRow[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load report data right now. Please try again.", 'REPORTS_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function applyPreset(p: Preset) {
    setPreset(p);
    if (p !== 'CUSTOM') {
      const r = rangeFor(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const ms = num(o.timestamp_ms);
      const day = ms > 0 ? nairobiIsoDate(new Date(ms)) : o.created_at ? nairobiIsoDate(new Date(o.created_at)) : '';
      if (from && day && day < from) return false;
      if (to && day && day > to) return false;
      if (type !== 'ALL' && (o.type || o.department) !== type) return false;
      return true;
    });
  }, [orders, from, to, type]);

  const report = useMemo(() => {
    const paid = filtered.filter((o) => o.status === 'PAID');
    const revenue = paid.reduce((s, o) => s + num(o.total), 0);
    const discount = paid.reduce((s, o) => s + num(o.discount), 0);
    const averageOrder = paid.length > 0 ? revenue / paid.length : 0;
    const byType: Record<string, { count: number; revenue: number }> = {};
    for (const o of paid) {
      const k = o.type || o.department || 'OTHER';
      byType[k] = byType[k] || { count: 0, revenue: 0 };
      byType[k].count += 1;
      byType[k].revenue += num(o.total);
    }
    const byDay: Record<string, number> = {};
    for (const o of paid) {
      const ms = num(o.timestamp_ms);
      const key = ms > 0 ? nairobiIsoDate(new Date(ms)) : o.created_at ? nairobiIsoDate(new Date(o.created_at)) : 'Unknown';
      byDay[key] = (byDay[key] || 0) + num(o.total);
    }
    const dayRows = Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0])).map(([date, amount]) => ({ date, amount }));
    return { paidCount: paid.length, revenue, discount, averageOrder, byType, dayRows, allCount: filtered.length };
  }, [filtered]);

  function exportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const header = ['Date', 'Department', 'Status', 'Payment', 'Cashier', 'Customer', 'Total', 'Discount', 'Reference'];
      const rows = filtered.map((o) => {
        const ms = num(o.timestamp_ms);
        const date = ms > 0 ? fmtDate(ms) : o.created_at ? fmtDate(o.created_at) : '';
        return [date, o.type || o.department || '', o.status || '', o.payment_method || '', o.cashier_name || '', o.customer_name || '', num(o.total), num(o.discount), o.id];
      });
      const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `urban-auto-express-report-${from}-to-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales & Finance"
        title="Business Reports"
        description="Date-filtered performance trends, department breakdowns, and CSV exports (Africa/Nairobi time)."
        icon={FileBarChart2}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadReports}
              disabled={loading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
            >
              <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={loading || filtered.length === 0 || exporting}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        }
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadReports} className="font-bold underline">Try again</button>
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-2">
            {(['TODAY', '7D', '30D', 'CUSTOM'] as Preset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`min-h-[40px] rounded-full px-4 text-[11px] font-bold uppercase tracking-wider transition ${
                  preset === p ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
                }`}
              >
                {p === 'TODAY' ? 'Today' : p === '7D' ? '7 days' : p === '30D' ? '30 days' : 'Custom'}
              </button>
            ))}
          </div>
          <label className="block text-xs font-semibold text-zinc-700">
            From
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('CUSTOM'); }} className="mt-1 h-10 min-w-[150px] rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]" />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            To
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset('CUSTOM'); }} className="mt-1 h-10 min-w-[150px] rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]" />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Department
            <select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-10 min-w-[150px] rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]">
              <option value="ALL">All departments</option>
              <option value="LOUNGE">Lounge</option>
              <option value="CARWASH">Car Wash</option>
              <option value="STORE">Retail Shop</option>
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DarkStatCard icon={FileBarChart2} label="Paid Revenue" value={fmtKES(report.revenue)} sub={`${report.paidCount} paid sales`} accent />
            <LightStatCard icon={FileBarChart2} label="Average Sale" value={fmtKES(report.averageOrder)} sub="Per paid transaction" />
            <LightStatCard icon={FileBarChart2} label="Discounts Given" value={fmtKES(report.discount)} sub="Across paid sales" />
            <LightStatCard icon={FileBarChart2} label="Matching Records" value={String(report.allCount)} sub="Including pending & refunded" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6A00]">Trend</p>
                  <h2 className="mt-1 text-base font-bold text-zinc-900">Daily Paid Sales</h2>
                </div>
                <span className="text-xs text-zinc-500">{report.dayRows.length} day(s)</span>
              </div>
              {report.dayRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-zinc-700">No paid sales in this date range.</p>
                  <p className="mt-1 text-xs text-zinc-500">Try widening the dates or selecting another department.</p>
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.dayRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#71717a' }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis tick={{ fontSize: 10, fill: '#71717a' }} tickLine={false} axisLine={false} width={72} tickFormatter={(v) => `KES ${num(v)}`} />
                      <Tooltip formatter={(value) => fmtKES(num(value))} />
                      <Bar dataKey="amount" fill="#FF6A00" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
              <div className="border-b border-zinc-100 p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6A00]">Breakdown</p>
                <h2 className="mt-1 text-base font-bold text-zinc-900">Revenue by Department</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3 text-right">Sales</th>
                    <th className="px-5 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(report.byType).map(([k, v]) => (
                    <tr key={k} className="border-b border-zinc-100 last:border-0">
                      <td className="px-5 py-3 font-medium text-zinc-800">{TYPE_LABELS[k] || k}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-zinc-600">{v.count}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(v.revenue)}</td>
                    </tr>
                  ))}
                  {Object.keys(report.byType).length === 0 && (
                    <tr><td colSpan={3} className="px-5 py-10 text-center text-zinc-500">No paid sales for selected filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
            <div className="border-b border-zinc-100 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6A00]">Detail</p>
              <h2 className="mt-1 text-base font-bold text-zinc-900">Transactions in Period</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-5 py-3">Date & Time</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Cashier</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 100).map((o) => (
                    <tr key={o.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                      <td className="px-5 py-3 whitespace-nowrap text-zinc-600">{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                      <td className="px-5 py-3 text-zinc-800">{TYPE_LABELS[o.type || o.department || ''] || o.type || o.department || '—'}</td>
                      <td className="px-5 py-3"><span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">{o.status || '—'}</span></td>
                      <td className="px-5 py-3 text-zinc-600">{o.payment_method || '—'}</td>
                      <td className="px-5 py-3 text-zinc-600">{o.cashier_name || '—'}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(num(o.total))}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openReceipt(o)}
                          aria-label={`View receipt for order #${o.id.slice(0, 8).toUpperCase()}`}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#FED7AA] bg-white px-2.5 text-[11px] font-bold text-[#C2410C] transition hover:bg-[#FFF7ED]"
                        >
                          <Printer className="h-3 w-3 text-[#FF6A00]" /> Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={7} className="px-5 py-10 text-center text-zinc-500">No sales in this date range.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ReceiptDialog
        data={activeReceipt}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}
