'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Search, Users } from 'lucide-react';

type Profile = { id: string; display_name: string; email: string; role: string; status: string | null; account_type: string; phone_number: string | null; assigned_units: string[] | null; created_at: string | null; disabled: boolean | null };

export default function StaffPage() {
  const supabase = getSupabaseBrowserClient();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const { data, error } = await supabase.from('profiles').select('id,display_name,email,role,status,account_type,phone_number,assigned_units,created_at,disabled').order('display_name', { ascending: true }).limit(2000);
        if (error) throw error;
        if (mounted) setRows(((data || []) as any[]).filter(r => r.account_type !== 'CLIENT' || ['ADMIN','MANAGER','SUPERVISOR','CASHIER','STOREKEEPER','ATTENDANT','KITCHEN','SUPER_ADMIN'].includes(r.role)));
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load staff.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter(r => !term || `${r.display_name} ${r.email} ${r.role} ${r.phone_number || ''}`.toLowerCase().includes(term));
  }, [rows, q]);

  const counts = useMemo(() => {
    const byRole: Record<string, number> = {};
    for (const r of rows) byRole[r.role] = (byRole[r.role] || 0) + 1;
    return byRole;
  }, [rows]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">People</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Staff</h1>
        <p className="mt-1 text-sm text-zinc-500">Existing staff accounts from Supabase profiles.</p>
      </div>
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Total Staff</p><p className="mt-2 text-2xl font-bold text-zinc-900">{rows.length}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Attendants</p><p className="mt-2 text-2xl font-bold text-zinc-900">{counts['ATTENDANT'] || 0}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Cashiers</p><p className="mt-2 text-2xl font-bold text-zinc-900">{counts['CASHIER'] || 0}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Admins/Managers</p><p className="mt-2 text-2xl font-bold text-zinc-900">{(counts['ADMIN'] || 0) + (counts['SUPER_ADMIN'] || 0) + (counts['MANAGER'] || 0)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="gap-4 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Staff Directory</CardTitle>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, email, role..." className="h-10 w-64 rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-3 font-semibold">Name</th><th className="px-5 py-3 font-semibold">Email</th><th className="px-5 py-3 font-semibold">Role</th><th className="px-5 py-3 font-semibold">Units</th><th className="px-5 py-3 font-semibold">Status</th>
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-500">Loading staff...</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-500">No staff found.</td></tr>
                : filtered.map(r => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/50">
                    <td className="px-5 py-3"><div className="font-medium text-zinc-900">{r.display_name || '—'}</div>{r.phone_number && <div className="text-[11px] text-zinc-400">{r.phone_number}</div>}</td>
                    <td className="px-5 py-3 text-zinc-600">{r.email}</td>
                    <td className="px-5 py-3"><span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{r.role}</span></td>
                    <td className="px-5 py-3 text-zinc-600">{(r.assigned_units && r.assigned_units.length) ? r.assigned_units.join(', ') : '—'}</td>
                    <td className="px-5 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${r.disabled ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>{r.disabled ? 'Disabled' : (r.status || 'Active')}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">Showing {filtered.length} of {rows.length} staff records</div>
        </CardContent>
      </Card>
    </div>
  );
}
