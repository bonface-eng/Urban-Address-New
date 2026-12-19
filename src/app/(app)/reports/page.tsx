'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileBarChart2 } from 'lucide-react';

type OrderRow = {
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

const TYPE_LABELS: Record<string, string> = { LOUNGE: 'Lounge', CARWASH: 'Car Wash', STORE: 'Retail Shop' };

function isoDate(d: Date) { return d.toISOString().slice(0, 10); }
function rangeFor(preset: Preset): { from: string; to: string } {
  const now = new Date();
  const to = isoDate(now);
  if (preset === 'TODAY') return { from: to, to };
  const days = preset === '7D' ? 7 : 30;
  const fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  return { from: isoDate(fromDate), to };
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

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('id,type,status,total,discount,timestamp_ms,created_at,payment_method,cashier_name,customer_name,department')
          .order('timestamp_ms', { ascending: false })
          .limit(5000);
        if (error) throw error;
        if (mounted) setOrders((data || []) as OrderRow[]);
      } catch (e: unknown) {
        if (mounted) setError(e instanceof Error ? e.message : 'Failed to load report data.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  function applyPreset(p: Preset) {
    setPreset(p);
    if (p !== 'CUSTOM') {
      const r = rangeFor(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  const filtered = useMemo(() => {
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : 0;
    const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
    return orders.filter((o) => {
      const t = num(o.timestamp_ms);
      if (t < fromMs || t > toMs) return false;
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
      const k = o.type || o.department || 'UNCATEGORISED';
      byType[k] = byType[k] || { count: 0, revenue: 0 };
      byType[k].count += 1;
      byType[k].revenue += num(o.total);
    }
    const byDay: Record<string, number> = {};
    for (const o of paid) {
      const d = new Date(num(o.timestamp_ms));
      const key = isNaN(d.getTime()) ? 'Unknown' : isoDate(d);
      byDay[key] = (byDay[key] || 0) + num(o.total);
    }
    const dayRows = Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0])).map(([date, amount]) => ({ date, amount }));
    return { paidCount: paid.length, revenue, discount, averageOrder, byType, dayRows, allCount: filtered.length, paid };
  }, [filtered]);

  function exportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const header = ['Date', 'Type', 'Status', 'Payment', 'Cashier', 'Customer', 'Total', 'Discount', 'ID'];
      const rows = filtered.map((o) => {
        const t = num(o.timestamp_ms);
        const date = t > 0 && !isNaN(new Date(t).getTime()) ? new Date(t).toISOString() : (o.created_at || '');
        return [date, o.type || o.department || '', o.status || '', o.payment_method || '', o.cashier_name || '', o.customer_name || '', num(o.total), num(o.discount), o.id];
      });
      const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `urban-auto-express-report-${from}-to-${to}${type === 'ALL' ? '' : `-${type.toLowerCase()}`}.csv`;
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
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F97316] text-white shadow-sm">
              <FileBarChart2 className="h-7 w-7" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">Sales & Finance</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Business Reports</h1>
              <p className="mt-1 text-sm text-zinc-500">Date-filtered performance from real Supabase transactions.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || filtered.length === 0 || exporting}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-zinc-500" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-2">
            {(['TODAY', '7D', '30D', 'CUSTOM'] as Preset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`min-h-[44px] rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${preset === p ? 'bg-[#18181B] text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900'}`}
              >
                {p === 'TODAY' ? 'Today' : p === '7D' ? '7 days' : p === '30D' ? '30 days' : 'Custom'}
              </button>
            ))}
          </div>
          <label className="block text-xs font-medium text-zinc-700">From
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset('CUSTOM'); }} className="mt-1 h-11 min-w-[150px] rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <label className="block text-xs font-medium text-zinc-700">To
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset('CUSTOM'); }} className="mt-1 h-11 min-w-[150px] rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <label className="block text-xs font-medium text-zinc-700">Department
            <select value={type} onChange={(e) => setType(e.target.value)} className="mt-1 h-11 min-w-[150px] rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20">
              <option value="ALL">All</option>
              <option value="LOUNGE">Lounge</option>
              <option value="CARWASH">Car Wash</option>
              <option value="STORE">Retail Shop</option>
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MiniStat label="Paid Revenue" value={fmtKES(report.revenue)} accent />
            <MiniStat label="Paid Transactions" value={String(report.paidCount)} />
            <MiniStat label="Average Order" value={fmtKES(report.averageOrder)} />
            <MiniStat label="Discounts Given" value={fmtKES(report.discount)} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Trend</p>
                  <h2 className="mt-1 text-lg font-bold text-zinc-900">Daily Revenue (Paid)</h2>
                </div>
                <span className="text-xs text-zinc-500">{report.dayRows.length} day(s)</span>
              </div>
              {report.dayRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-zinc-700">No paid data for this period</p>
                  <p className="mt-1 text-xs text-zinc-500">Adjust the date range or department filter.</p>
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.dayRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#71717a' }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis tick={{ fontSize: 10, fill: '#71717a' }} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => `KES ${num(v)}`} />
                      <Tooltip formatter={(value) => fmtKES(num(value))} labelFormatter={(l) => String(l)} />
                      <Bar dataKey="amount" fill="#F97316" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="border-b border-zinc-100 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Breakdown</p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">Revenue by Department</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-3 font-semibold">Department</th>
                      <th className="px-5 py-3 font-semibold text-right">Transactions</th>
                      <th className="px-5 py-3 font-semibold text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(report.byType).map(([k, v]) => (
                      <tr key={k} className="border-b border-zinc-100 last:border-0">
                        <td className="px-5 py-3 text-zinc-800">{TYPE_LABELS[k] || k}</td>
                        <td className="px-5 py-3 text-right tabular-nums text-zinc-600">{v.count}</td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums text-zinc-900">{fmtKES(v.revenue)}</td>
                      </tr>
                    ))}
                    {Object.keys(report.byType).length === 0 && (
                      <tr><td colSpan={3} className="px-5 py-8 text-center text-zinc-500">No paid data for selected filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">{report.paidCount} paid of {report.allCount} filtered records</div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-100 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Detail</p>
              <h2 className="mt-1 text-lg font-bold text-zinc-900">Transactions in Period</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Department</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Payment</th>
                    <th className="px-5 py-3 font-semibold">Cashier</th>
                    <th className="px-5 py-3 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 100).map((o) => (
                    <tr key={o.id} className="border-b border-zinc-100 last:border-0">
                      <td className="px-5 py-3 text-zinc-600">{num(o.timestamp_ms) > 0 ? new Date(num(o.timestamp_ms)).toLocaleString('en-KE') : (o.created_at || '—')}</td>
                      <td className="px-5 py-3 text-zinc-800">{TYPE_LABELS[o.type || o.department || ''] || o.type || o.department || '—'}</td>
                      <td className="px-5 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${o.status === 'PAID' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : o.status === 'PENDING' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-zinc-200 bg-zinc-100 text-zinc-600'}`}>{o.status || '—'}</span></td>
                      <td className="px-5 py-3 text-zinc-600">{o.payment_method || '—'}</td>
                      <td className="px-5 py-3 text-zinc-600">{o.cashier_name || '—'}</td>
                      <td className="px-5 py-3 text-right font-medium tabular-nums text-zinc-900">{fmtKES(num(o.total))}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-zinc-500">No transactions in this period.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
              Showing {Math.min(100, filtered.length)} of {filtered.length} filtered records{filtered.length > 100 ? ' (export CSV for all)' : ''}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${accent ? 'text-primary' : 'text-zinc-900'}`}>{value}</p>
    </div>
  );
}
