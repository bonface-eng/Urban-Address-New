'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, num } from '@/lib/utils';
import { Search, Package, AlertTriangle } from 'lucide-react';

type Inv = { id: string; name: string; category: string; price: number; cost_price: number; stock_level: number; min_stock: number; unit: string; department: string | null; barcode: string | null; track_stock: boolean; archived: boolean; service_type: string | null; image_url: string | null };

export default function InventoryPage() {
  const supabase = getSupabaseBrowserClient();
  const [items, setItems] = useState<Inv[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [unit, setUnit] = useState('ALL');
  const [showLow, setShowLow] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true); setError(null);
      try {
        const { data, error } = await supabase.from('inventory').select('id,name,category,price,cost_price,stock_level,min_stock,unit,department,barcode,track_stock,archived,service_type,image_url').eq('archived', false).order('name', { ascending: true }).limit(5000);
        if (error) throw error;
        if (mounted) setItems((data || []) as any);
      } catch (e: any) { if (mounted) setError(e?.message || 'Failed to load inventory.'); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter(i => {
      if (unit !== 'ALL' && i.unit !== unit) return false;
      if (showLow && !(i.track_stock !== false && num(i.stock_level) <= num(i.min_stock))) return false;
      if (term) {
        const hay = `${i.name} ${i.category} ${i.barcode || ''} ${i.department || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [items, q, unit, showLow]);

  const stats = useMemo(() => {
    const active = items;
    const low = active.filter(i => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock)).length;
    const retail = active.reduce((s, i) => s + num(i.stock_level) * num(i.price), 0);
    const cost = active.reduce((s, i) => s + num(i.stock_level) * num(i.cost_price), 0);
    return { count: active.length, low, retail, cost };
  }, [items]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Inventory & Service</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Inventory</h1>
        <p className="mt-1 text-sm text-zinc-500">Live inventory records from Supabase.</p>
      </div>

      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Active Products" value={String(stats.count)} />
        <MiniStat label="Low Stock" value={String(stats.low)} warn={stats.low > 0} />
        <MiniStat label="Retail Value" value={fmtKES(stats.retail)} />
        <MiniStat label="Cost Value" value={fmtKES(stats.cost)} />
      </div>

      <Card>
        <CardHeader className="gap-4 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2"><Package className="h-4 w-4 text-primary" /> Product Catalogue</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, category, barcode..."
                className="h-10 w-64 rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            </div>
            <select value={unit} onChange={e => setUnit(e.target.value)} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary">
              <option value="ALL">All units</option>
              <option value="LOUNGE">Lounge</option>
              <option value="STORE">Store</option>
              <option value="CARWASH">Car Wash</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-zinc-600">
              <input type="checkbox" checked={showLow} onChange={e => setShowLow(e.target.checked)} className="rounded border-zinc-300" />
              Low stock only
            </label>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Unit</th>
                  <th className="px-5 py-3 font-semibold text-right">Price</th>
                  <th className="px-5 py-3 font-semibold text-right">Cost</th>
                  <th className="px-5 py-3 font-semibold text-right">Stock</th>
                  <th className="px-5 py-3 font-semibold text-right">Min</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="px-5 py-10 text-center text-sm text-zinc-500">Loading inventory...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={8} className="px-5 py-10 text-center text-sm text-zinc-500">No products found.</td></tr>
                ) : filtered.map(p => {
                  const low = p.track_stock !== false && num(p.stock_level) <= num(p.min_stock);
                  return (
                    <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/50">
                      <td className="px-5 py-3">
                        <div className="font-medium text-zinc-900">{p.name}</div>
                        {p.barcode && <div className="text-[11px] text-zinc-400">{p.barcode}</div>}
                      </td>
                      <td className="px-5 py-3 text-zinc-600">{p.category || '—'}</td>
                      <td className="px-5 py-3"><span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{p.unit}</span></td>
                      <td className="px-5 py-3 text-right text-zinc-900">{fmtKES(num(p.price))}</td>
                      <td className="px-5 py-3 text-right text-zinc-500">{fmtKES(num(p.cost_price))}</td>
                      <td className={`px-5 py-3 text-right font-medium ${low ? 'text-amber-700' : 'text-zinc-900'}`}>{num(p.stock_level)}</td>
                      <td className="px-5 py-3 text-right text-zinc-500">{num(p.min_stock)}</td>
                      <td className="px-5 py-3">
                        {low ? <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"><AlertTriangle className="h-3 w-3" /> Low</span>
                          : <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">OK</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">Showing {filtered.length} of {items.length} products</div>
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card><CardContent className="p-5"><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p><p className={`mt-2 text-2xl font-bold ${warn ? 'text-amber-700' : 'text-zinc-900'}`}>{value}</p></CardContent></Card>
  );
}
