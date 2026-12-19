'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, fmtDate, num } from '@/lib/utils';

export default function FinancePage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const [oRes, eRes] = await Promise.all([
          supabase.from('orders').select('id,type,status,total,payment_method,timestamp_ms,created_at,cashier_name').order('timestamp_ms', { ascending: false }).limit(2000),
          supabase.from('expenses').select('*').order('created_at', { ascending: false }).limit(500),
        ]);
        if (oRes.error) throw oRes.error;
        if (mounted) { setOrders(oRes.data || []); setExpenses(eRes.data || []); if (eRes.error) console.warn('expenses:', eRes.error.message); }
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load finance data.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const stats = useMemo(() => {
    const paid = orders.filter(o => o.status === 'PAID');
    const revenue = paid.reduce((s, o) => s + num(o.total), 0);
    const byMethod: Record<string, number> = {};
    for (const o of paid) { const k = o.payment_method || 'UNKNOWN'; byMethod[k] = (byMethod[k] || 0) + num(o.total); }
    const byType: Record<string, number> = {};
    for (const o of paid) { const k = o.type || 'UNKNOWN'; byType[k] = (byType[k] || 0) + num(o.total); }
    const totalExpenses = expenses.reduce((s, e) => s + num(e.amount ?? e.total ?? e.value ?? 0), 0);
    return { revenue, byMethod, byType, totalExpenses, net: revenue - totalExpenses, paidCount: paid.length };
  }, [orders, expenses]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Sales & Finance</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Finance</h1>
        <p className="mt-1 text-sm text-zinc-500">Financial summary from real Supabase orders and expense records.</p>
      </div>
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {loading ? <div className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Total Revenue (Paid)</p><p className="mt-2 text-2xl font-bold text-primary">{fmtKES(stats.revenue)}</p><p className="mt-1 text-xs text-zinc-500">{stats.paidCount} paid orders</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Total Expenses</p><p className="mt-2 text-2xl font-bold text-zinc-900">{fmtKES(stats.totalExpenses)}</p><p className="mt-1 text-xs text-zinc-500">{expenses.length} records</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Net (Revenue - Expenses)</p><p className={`mt-2 text-2xl font-bold ${stats.net >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{fmtKES(stats.net)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Departments</p><p className="mt-2 text-sm text-zinc-700">Lounge: <span className="font-semibold">{fmtKES(stats.byType['LOUNGE'] || 0)}</span></p><p className="text-sm text-zinc-700">Car Wash: <span className="font-semibold">{fmtKES(stats.byType['CARWASH'] || 0)}</span></p><p className="text-sm text-zinc-700">Store: <span className="font-semibold">{fmtKES(stats.byType['STORE'] || 0)}</span></p></CardContent></Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Revenue by Payment Method</CardTitle></CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm"><thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500"><th className="px-5 py-3 font-semibold">Method</th><th className="px-5 py-3 font-semibold text-right">Amount</th></tr></thead>
                  <tbody>{Object.entries(stats.byMethod).sort((a,b)=>b[1]-a[1]).map(([k,v]) => (<tr key={k} className="border-b border-zinc-100 last:border-0"><td className="px-5 py-3 text-zinc-800">{k}</td><td className="px-5 py-3 text-right font-medium">{fmtKES(v)}</td></tr>))}{Object.keys(stats.byMethod).length===0 && <tr><td colSpan={2} className="px-5 py-8 text-center text-zinc-500">No data.</td></tr>}</tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Recent Expenses</CardTitle></CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm"><thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500"><th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">Description</th><th className="px-5 py-3 font-semibold text-right">Amount</th></tr></thead>
                  <tbody>{expenses.slice(0,10).map((e:any) => (<tr key={e.id} className="border-b border-zinc-100 last:border-0"><td className="px-5 py-3 text-zinc-600">{fmtDate(e.created_at || e.date || e.timestamp_ms)}</td><td className="px-5 py-3 text-zinc-800">{e.description || e.title || e.category || e.expense_type || '—'}</td><td className="px-5 py-3 text-right font-medium">{fmtKES(num(e.amount ?? e.total ?? e.value ?? 0))}</td></tr>))}{expenses.length===0 && <tr><td colSpan={3} className="px-5 py-8 text-center text-zinc-500">No expense records found (or table not accessible).</td></tr>}</tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
