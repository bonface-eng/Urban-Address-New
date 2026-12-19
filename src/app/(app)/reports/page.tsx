'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, num } from '@/lib/utils';

export default function ReportsPage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0,10); });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0,10));
  const [type, setType] = useState('ALL');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const { data, error } = await supabase.from('orders').select('id,type,status,total,discount,timestamp_ms,created_at,payment_method,cashier_name').order('timestamp_ms', { ascending: false }).limit(5000);
        if (error) throw error;
        if (mounted) setOrders(data || []);
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load report data.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const fromMs = from ? new Date(from + 'T00:00:00').getTime() : 0;
    const toMs = to ? new Date(to + 'T23:59:59.999').getTime() : Infinity;
    return orders.filter(o => {
      const t = num(o.timestamp_ms);
      if (t < fromMs || t > toMs) return false;
      if (type !== 'ALL' && o.type !== type) return false;
      return true;
    });
  }, [orders, from, to, type]);

  const report = useMemo(() => {
    const paid = filtered.filter(o => o.status === 'PAID');
    const revenue = paid.reduce((s, o) => s + num(o.total), 0);
    const discount = paid.reduce((s, o) => s + num(o.discount), 0);
    const byType: Record<string, { count: number; revenue: number }> = {};
    for (const o of paid) {
      const k = o.type || 'UNKNOWN';
      byType[k] = byType[k] || { count: 0, revenue: 0 };
      byType[k].count += 1;
      byType[k].revenue += num(o.total);
    }
    const byDay: Record<string, number> = {};
    for (const o of paid) {
      const d = new Date(num(o.timestamp_ms));
      const key = isNaN(d.getTime()) ? 'Unknown' : d.toISOString().slice(0,10);
      byDay[key] = (byDay[key] || 0) + num(o.total);
    }
    const dayRows = Object.entries(byDay).sort((a,b) => b[0].localeCompare(a[0])).slice(0, 31);
    return { paidCount: paid.length, revenue, discount, byType, dayRows, allCount: filtered.length };
  }, [filtered]);

  function exportCsv() {
    const header = ['Date', 'Type', 'Status', 'Payment', 'Cashier', 'Total', 'Discount', 'ID'];
    const rows = filtered.map(o => [new Date(num(o.timestamp_ms)).toISOString(), o.type, o.status, o.payment_method || '', o.cashier_name || '', num(o.total), num(o.discount), o.id]);
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `urban-auto-express-report-${from}-to-${to}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Sales & Finance</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Reports</h1>
          <p className="mt-1 text-sm text-zinc-500">Date-filtered business reports from real Supabase transactions.</p>
        </div>
        <button onClick={exportCsv} className="h-10 rounded-md border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50">Export CSV</button>
      </div>
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <Card>
        <CardContent className="p-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-zinc-700">From<input type="date" value={from} onChange={e => setFrom(e.target.value)} className="mt-1 block h-10 rounded-md border border-zinc-200 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-zinc-700">To<input type="date" value={to} onChange={e => setTo(e.target.value)} className="mt-1 block h-10 rounded-md border border-zinc-200 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-zinc-700">Department<select value={type} onChange={e => setType(e.target.value)} className="mt-1 block h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm"><option value="ALL">All</option><option value="LOUNGE">Lounge</option><option value="CARWASH">Car Wash</option><option value="STORE">Store</option></select></label>
        </CardContent>
      </Card>

      {loading ? <div className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Paid Revenue</p><p className="mt-2 text-2xl font-bold text-primary">{fmtKES(report.revenue)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Paid Transactions</p><p className="mt-2 text-2xl font-bold text-zinc-900">{report.paidCount}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Discounts Given</p><p className="mt-2 text-2xl font-bold text-zinc-900">{fmtKES(report.discount)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">All Records (filtered)</p><p className="mt-2 text-2xl font-bold text-zinc-900">{report.allCount}</p></CardContent></Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Revenue by Department</CardTitle></CardHeader>
              <CardContent className="p-0"><table className="w-full text-sm"><thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500"><th className="px-5 py-3 font-semibold">Department</th><th className="px-5 py-3 font-semibold text-right">Transactions</th><th className="px-5 py-3 font-semibold text-right">Revenue</th></tr></thead><tbody>
                {Object.entries(report.byType).map(([k,v]) => (<tr key={k} className="border-b border-zinc-100 last:border-0"><td className="px-5 py-3 text-zinc-800">{k}</td><td className="px-5 py-3 text-right text-zinc-600">{v.count}</td><td className="px-5 py-3 text-right font-medium">{fmtKES(v.revenue)}</td></tr>))}
                {Object.keys(report.byType).length===0 && <tr><td colSpan={3} className="px-5 py-8 text-center text-zinc-500">No paid data for selected filters.</td></tr>}
              </tbody></table></CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Daily Revenue (Paid)</CardTitle></CardHeader>
              <CardContent className="p-0"><table className="w-full text-sm"><thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500"><th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold text-right">Revenue</th></tr></thead><tbody>
                {report.dayRows.map(([day, rev]) => (<tr key={day} className="border-b border-zinc-100 last:border-0"><td className="px-5 py-3 text-zinc-800">{day}</td><td className="px-5 py-3 text-right font-medium">{fmtKES(rev)}</td></tr>))}
                {report.dayRows.length===0 && <tr><td colSpan={2} className="px-5 py-8 text-center text-zinc-500">No data.</td></tr>}
              </tbody></table></CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
