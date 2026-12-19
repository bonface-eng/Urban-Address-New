'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { AlertTriangle, Package, Search, Wrench } from 'lucide-react';

type Inv = {
  id: string;
  name: string;
  category: string | null;
  price: number | null;
  cost_price: number | null;
  stock_level: number | null;
  min_stock: number | null;
  unit: string | null;
  department: string | null;
  barcode: string | null;
  track_stock: boolean | null;
  archived: boolean | null;
  service_type: string | null;
  image_url: string | null;
};

type Tab = 'ALL' | 'LOUNGE' | 'STORE' | 'SERVICES';

const TABS: { id: Tab; label: string }[] = [
  { id: 'ALL', label: 'All Products' },
  { id: 'LOUNGE', label: 'Lounge' },
  { id: 'STORE', label: 'Store' },
  { id: 'SERVICES', label: 'Services' },
];

function isService(item: Inv) {
  return (item.unit || '').toUpperCase() === 'CARWASH';
}

function costMissing(item: Inv) {
  // Treat null/undefined/0 as missing for margin reporting (do not guess).
  return item.cost_price == null || num(item.cost_price) === 0;
}

function marginPct(item: Inv): number | null {
  const price = num(item.price);
  const cost = num(item.cost_price);
  if (costMissing(item) || price <= 0) return null;
  return ((price - cost) / price) * 100;
}

export default function InventoryPage() {
  const supabase = getSupabaseBrowserClient();
  const [items, setItems] = useState<Inv[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('ALL');
  const [showLow, setShowLow] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Include archived so Services tab can show Active/Archived counts faithfully.
        const { data, error } = await supabase
          .from('inventory')
          .select('id,name,category,price,cost_price,stock_level,min_stock,unit,department,barcode,track_stock,archived,service_type,image_url')
          .order('name', { ascending: true })
          .limit(5000);
        if (error) throw error;
        if (mounted) setItems((data || []) as Inv[]);
      } catch (e: unknown) {
        if (mounted) setError(e instanceof Error ? e.message : 'Failed to load inventory.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const scoped = useMemo(() => {
    return items.filter((i) => {
      if (tab === 'SERVICES') return isService(i);
      if (tab === 'LOUNGE') return (i.unit || '').toUpperCase() === 'LOUNGE';
      if (tab === 'STORE') return (i.unit || '').toUpperCase() === 'STORE';
      // ALL products = non-service by default
      return !isService(i);
    });
  }, [items, tab]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return scoped.filter((i) => {
      if (!showArchived && i.archived) return false;
      if (showArchived && !i.archived && tab === 'SERVICES') {
        // when showArchived toggle is on for services, show all (including archived). handled by not filtering.
      }
      // For non-services, default hides archived unless toggled on.
      if (tab !== 'SERVICES' && !showArchived && i.archived) return false;
      if (showLow && !isService(i)) {
        const low = i.track_stock !== false && num(i.stock_level) <= num(i.min_stock);
        if (!low) return false;
      }
      if (term) {
        const hay = `${i.name || ''} ${i.category || ''} ${i.barcode || ''} ${i.department || ''} ${i.service_type || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [scoped, q, showLow, showArchived, tab]);

  const stats = useMemo(() => {
    if (tab === 'SERVICES') {
      const allServices = scoped;
      const active = allServices.filter((i) => !i.archived);
      const archived = allServices.filter((i) => !!i.archived);
      const avgPrice = active.length > 0 ? active.reduce((s, i) => s + num(i.price), 0) / active.length : 0;
      const categories = new Set(active.map((i) => (i.category || 'Uncategorized').trim()).filter(Boolean)).size;
      return { kind: 'services' as const, total: allServices.length, active: active.length, archived: archived.length, avgPrice, categories };
    }
    // Product stats based on active (non-archived) items in current scope.
    const active = scoped.filter((i) => !i.archived);
    const low = active.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock)).length;
    const retail = active.reduce((s, i) => s + num(i.stock_level) * num(i.price), 0);
    const cost = active.reduce((s, i) => s + num(i.stock_level) * num(i.cost_price), 0);
    const missingCostCount = active.filter((i) => i.track_stock !== false && costMissing(i)).length;
    const negativeStockCount = active.filter((i) => num(i.stock_level) < 0).length;
    return { kind: 'products' as const, count: active.length, low, retail, cost, missingCostCount, negativeStockCount };
  }, [scoped, tab]);

  const isServicesTab = tab === 'SERVICES';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Inventory & Service</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Inventory</h1>
        <p className="mt-1 text-sm text-zinc-500">Live inventory and service records from Supabase.</p>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setShowLow(false); }}
            className={`min-h-[44px] rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${tab === t.id ? 'bg-[#18181B] text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {stats.kind === 'services' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <MiniStat label="Total Services" value={String(stats.total)} />
          <MiniStat label="Active" value={String(stats.active)} />
          <MiniStat label="Archived" value={String(stats.archived)} muted={stats.archived === 0} />
          <MiniStat label="Average Price" value={fmtKES(stats.avgPrice)} />
          <MiniStat label="Categories" value={String(stats.categories)} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MiniStat label="Active Products" value={String(stats.count)} />
          <MiniStat label="Low Stock" value={String(stats.low)} warn={stats.low > 0} />
          <MiniStat label="Retail Value" value={fmtKES(stats.retail)} />
          <MiniStat label="Cost Value" value={fmtKES(stats.cost)} />
        </div>
      )}

      {stats.kind === 'products' && (stats.missingCostCount > 0 || stats.negativeStockCount > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-medium">Data quality notice</p>
              <p className="mt-0.5 text-xs text-amber-800">
                {stats.missingCostCount > 0 ? `${stats.missingCostCount} active product(s) have missing/zero cost price (margin shown as N/A). ` : ''}
                {stats.negativeStockCount > 0 ? `${stats.negativeStockCount} product(s) have negative stock values (displayed as recorded).` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-zinc-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {isServicesTab ? <Wrench className="h-4 w-4 text-primary" /> : <Package className="h-4 w-4 text-primary" />}
            <div>
              <h2 className="text-base font-semibold text-zinc-900">{isServicesTab ? 'Service Catalogue' : 'Product Catalogue'}</h2>
              <p className="text-xs text-zinc-500">{isServicesTab ? 'Car wash services (from inventory records where unit is CARWASH).' : 'Live product records from Supabase.'}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isServicesTab ? 'Search service, category...' : 'Search name, category, barcode...'}
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-72"
              />
            </div>
            {!isServicesTab && (
              <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-700">
                <input type="checkbox" checked={showLow} onChange={(e) => setShowLow(e.target.checked)} className="h-4 w-4 rounded border-zinc-300 text-primary focus:ring-primary/30" />
                Low stock only
              </label>
            )}
            <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-700">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="h-4 w-4 rounded border-zinc-300 text-primary focus:ring-primary/30" />
              Show archived
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-5 py-3 font-semibold">{isServicesTab ? 'Service' : 'Product'}</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">{isServicesTab ? 'Type' : 'Unit'}</th>
                <th className="px-5 py-3 font-semibold text-right">Price</th>
                <th className="px-5 py-3 font-semibold text-right">Cost</th>
                <th className="px-5 py-3 font-semibold text-right">Margin</th>
                {!isServicesTab && <th className="px-5 py-3 font-semibold text-right">Stock</th>}
                {!isServicesTab && <th className="px-5 py-3 font-semibold text-right">Min</th>}
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={isServicesTab ? 7 : 9} className="px-5 py-10 text-center text-sm text-zinc-500">Loading inventory...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={isServicesTab ? 7 : 9} className="px-5 py-10 text-center text-sm text-zinc-500">No {isServicesTab ? 'services' : 'products'} found.</td></tr>
              ) : filtered.map((p) => {
                const low = !isServicesTab && p.track_stock !== false && num(p.stock_level) <= num(p.min_stock);
                const negative = num(p.stock_level) < 0;
                const missingCost = costMissing(p);
                const margin = marginPct(p);
                return (
                  <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/50">
                    <td className="px-5 py-3">
                      <div className="font-medium text-zinc-900">{p.name || '—'}</div>
                      {p.image_url && p.image_url.trim() ? (
                        <Image
                          src={p.image_url}
                          alt={p.name || 'Product'}
                          className="h-6 w-6 object-contain rounded-md margin-right-2"
                        />
                      ) : null}
                      {p.barcode && <div className="text-[11px] text-zinc-400">{p.barcode}</div>}
                      {negative && <div className="mt-1 text-[11px] font-medium text-amber-700">Data warning: negative stock value</div>}
                    </td>
                    <td className="px-5 py-3 text-zinc-600">{p.category || '—'}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                        {isServicesTab ? (p.service_type || p.unit || 'CARWASH') : (p.unit || '—')}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-zinc-900">{fmtKES(num(p.price))}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-zinc-500">
                      {missingCost ? <span className="text-zinc-400" title="Cost price missing or zero; margin cannot be calculated">N/A</span> : fmtKES(num(p.cost_price))}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {margin == null ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500" title="Margin unavailable because cost price is missing/zero or price is invalid">N/A</span>
                      ) : (
                        <span className={margin < 0 ? 'font-medium text-red-600' : 'text-zinc-700'}>{margin.toFixed(1)}%</span>
                      )}
                    </td>
                    {!isServicesTab && (
                      <td className={`px-5 py-3 text-right font-medium tabular-nums ${negative ? 'text-amber-700' : low ? 'text-amber-700' : 'text-zinc-900'}`}>
                        {p.track_stock === false ? <span className="text-zinc-400">—</span> : num(p.stock_level)}
                      </td>
                    )}
                    {!isServicesTab && (
                      <td className="px-5 py-3 text-right tabular-nums text-zinc-500">{p.track_stock === false ? <span className="text-zinc-400">—</span> : num(p.min_stock)}</td>
                    )}
                    <td className="px-5 py-3">
                      {p.archived ? (
                        <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">Archived</span>
                      ) : isServicesTab ? (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Active</span>
                      ) : low ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"><AlertTriangle className="h-3 w-3" /> Low</span>
                      ) : (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">Showing {filtered.length} of {scoped.length} {isServicesTab ? 'services' : 'products'}{!showArchived ? ' (archived hidden)' : ''}</div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, warn, muted }: { label: string; value: string; warn?: boolean; muted?: boolean }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${warn ? 'text-amber-700' : muted ? 'text-zinc-400' : 'text-zinc-900'}`}>{value}</p>
    </div>
  );
}
