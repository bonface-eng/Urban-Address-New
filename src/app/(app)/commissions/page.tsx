'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { Banknote } from 'lucide-react';

type Comm = { id: string; attendant_name: string; service_name: string; commission_amount: number; base_amount: number; status: string; entry_type: string; created_at: string; ticket_id: string };

export default function CommissionsPage() {
  const supabase = getSupabaseBrowserClient();
  const [rows, setRows] = useState<Comm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const { data, error } = await supabase.from('carwash_commission_ledger').select('id,attendant_name,service_name,commission_amount,base_amount,status,entry_type,created_at,ticket_id').order('created_at', { ascending: false }).limit(2000);
        if (error) throw error;
        if (mounted) setRows((data || []) as any);
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load commissions.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter(r => !term || `${r.attendant_name} ${r.service_name} ${r.ticket_id} ${r.status}`.toLowerCase().includes(term));
  }, [rows, q]);

  const stats = useMemo(() => {
    const posted = rows.filter(r => r.status === 'POSTED');
    const earned = posted.filter(r => r.entry_type === 'EARNED').reduce((s, r) => s + num(r.commission_amount), 0);
    const reversals = posted.filter(r => r.entry_type === 'REVERSAL').reduce((s, r) => s + num(r.commission_amount), 0);
    return { net: earned + reversals, earned, reversals, count: rows.length };
  }, [rows]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Inventory & Service</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Commission Ledger</h1>
        <p className="mt-1 text-sm text-zinc-500">Existing car wash commission records from Supabase.</p>
      </div>
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Net Posted</p><p className="mt-2 text-2xl font-bold text-primary">{fmtKES(stats.net)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Earned (Posted)</p><p className="mt-2 text-2xl font-bold text-zinc-900">{fmtKES(stats.earned)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Reversals (Posted)</p><p className="mt-2 text-2xl font-bold text-zinc-900">{fmtKES(stats.reversals)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Entries</p><p className="mt-2 text-2xl font-bold text-zinc-900">{stats.count}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="gap-4 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2"><Banknote className="h-4 w-4 text-primary" /> Commission Entries</CardTitle>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search attendant, service, ticket..." className="h-10 w-64 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">Attendant</th><th className="px-5 py-3 font-semibold">Service</th><th className="px-5 py-3 font-semibold">Type</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold text-right">Base</th><th className="px-5 py-3 font-semibold text-right">Commission</th>
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500">Loading commissions...</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500">No commission entries found.</td></tr>
                : filtered.map(r => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/50">
                    <td className="px-5 py-3 text-zinc-600 whitespace-nowrap">{fmtDate(r.created_at)}</td>
                    <td className="px-5 py-3 font-medium text-zinc-900">{r.attendant_name || '—'}</td>
                    <td className="px-5 py-3 text-zinc-600">{r.service_name || '—'}</td>
                    <td className="px-5 py-3 text-zinc-600">{r.entry_type}</td>
                    <td className="px-5 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${r.status === 'POSTED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{r.status}</span></td>
                    <td className="px-5 py-3 text-right text-zinc-600">{fmtKES(num(r.base_amount))}</td>
                    <td className={`px-5 py-3 text-right font-medium ${num(r.commission_amount) < 0 ? 'text-red-700' : 'text-zinc-900'}`}>{fmtKES(num(r.commission_amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">Showing {filtered.length} of {rows.length} entries</div>
        </CardContent>
      </Card>
    </div>
  );
}
