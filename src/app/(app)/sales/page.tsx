'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { Search } from 'lucide-react';

type Order = { id: string; type: string; status: string; total: number; discount: number; payment_method: string | null; cashier_name: string | null; customer_name: string | null; timestamp_ms: number | null; created_at: string | null; payment_status: string | null; department: string | null };

export default function SalesPage() {
  const supabase = getSupabaseBrowserClient();
  const [rows, setRows] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const { data, error } = await supabase.from('orders').select('id,type,status,total,discount,payment_method,cashier_name,customer_name,timestamp_ms,created_at,payment_status,department').order('timestamp_ms', { ascending: false }).limit(2000);
        if (error) throw error;
        if (mounted) setRows((data || []) as any);
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load sales.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter(r => {
      if (type !== 'ALL' && r.type !== type) return false;
      if (status !== 'ALL' && r.status !== status) return false;
      if (term) {
        const hay = `${r.id} ${r.customer_name || ''} ${r.cashier_name || ''} ${r.payment_method || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [rows, q, type, status]);

  const totals = useMemo(() => {
    const paid = filtered.filter(r => r.status === 'PAID');
    return { count: filtered.length, paidCount: paid.length, revenue: paid.reduce((s, r) => s + num(r.total), 0) };
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Sales & Finance</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Sales History</h1>
        <p className="mt-1 text-sm text-zinc-500">All sales transactions from the existing Supabase records.</p>
      </div>
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Transactions</p><p className="mt-2 text-2xl font-bold text-zinc-900">{totals.count}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Paid Transactions</p><p className="mt-2 text-2xl font-bold text-zinc-900">{totals.paidCount}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Paid Revenue (filtered)</p><p className="mt-2 text-2xl font-bold text-primary">{fmtKES(totals.revenue)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="gap-4 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Transactions</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search id, customer, cashier..." className="h-10 w-64 rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            </div>
            <select value={type} onChange={e => setType(e.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none"><option value="ALL">All types</option><option value="LOUNGE">Lounge</option><option value="CARWASH">Car Wash</option><option value="STORE">Store</option></select>
            <select value={status} onChange={e => setStatus(e.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none"><option value="ALL">All statuses</option><option value="PAID">Paid</option><option value="PENDING">Pending</option><option value="CANCELLED">Cancelled</option><option value="VOIDED">Voided</option><option value="REFUNDED">Refunded</option></select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">ID</th><th className="px-5 py-3 font-semibold">Type</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Payment</th><th className="px-5 py-3 font-semibold">Cashier</th><th className="px-5 py-3 font-semibold text-right">Total</th>
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500">Loading sales...</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500">No transactions found.</td></tr>
                : filtered.map(r => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/50">
                    <td className="px-5 py-3 text-zinc-600 whitespace-nowrap">{fmtDate(num(r.timestamp_ms) || r.created_at)}</td>
                    <td className="px-5 py-3 font-mono text-[11px] text-zinc-500">{r.id.slice(0, 8)}</td>
                    <td className="px-5 py-3"><span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{r.type}</span></td>
                    <td className="px-5 py-3"><Badge status={r.status} /></td>
                    <td className="px-5 py-3 text-zinc-600">{r.payment_method || '—'}</td>
                    <td className="px-5 py-3 text-zinc-600">{r.cashier_name || '—'}</td>
                    <td className="px-5 py-3 text-right font-medium text-zinc-900">{fmtKES(num(r.total))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">Showing {filtered.length} of {rows.length} records</div>
        </CardContent>
      </Card>
    </div>
  );
}

function Badge({ status }: { status: string }) {
  const styles: Record<string, string> = { PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200', PENDING: 'bg-amber-50 text-amber-700 border-amber-200', CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200', VOIDED: 'bg-red-50 text-red-700 border-red-200', REFUNDED: 'bg-red-50 text-red-700 border-red-200' };
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status] || 'bg-zinc-100 text-zinc-600 border-zinc-200'}`}>{status}</span>;
}
