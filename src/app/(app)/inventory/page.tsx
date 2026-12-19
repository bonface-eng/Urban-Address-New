'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Package, RefreshCcw, Search, Wrench } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type InventoryItem = {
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
const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'ALL', label: 'All Products' },
  { id: 'LOUNGE', label: 'Lounge' },
  { id: 'STORE', label: 'Retail Shop' },
  { id: 'SERVICES', label: 'Car Wash Services' },
];

const PAGE_SIZE = 30;

function isService(item: InventoryItem) {
  return (item.unit || '').toUpperCase() === 'CARWASH';
}

function costMissing(item: InventoryItem) {
  return item.cost_price == null || num(item.cost_price) === 0;
}

function marginPct(item: InventoryItem): number | null {
  const price = num(item.price);
  const cost = num(item.cost_price);
  if (costMissing(item) || price <= 0) return null;
  return ((price - cost) / price) * 100;
}

export default function InventoryPage() {
  const supabase = getSupabaseBrowserClient();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('ALL');
  const [showLow, setShowLow] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from('inventory')
        .select('id,name,category,price,cost_price,stock_level,min_stock,unit,department,barcode,track_stock,archived,service_type,image_url')
        .order('name', { ascending: true })
        .limit(5000);
      if (fetchErr) throw fetchErr;
      setItems((data || []) as InventoryItem[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load inventory right now. Please try again.", 'INVENTORY_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const scoped = useMemo(() => {
    return items.filter((i) => {
      if (tab === 'SERVICES') return isService(i);
      if (tab === 'LOUNGE') return (i.unit || '').toUpperCase() === 'LOUNGE';
      if (tab === 'STORE') return (i.unit || '').toUpperCase() === 'STORE';
      return !isService(i);
    });
  }, [items, tab]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return scoped.filter((i) => {
      if (!showArchived && i.archived) return false;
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
  }, [scoped, q, showLow, showArchived]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const stats = useMemo(() => {
    const active = scoped.filter((i) => !i.archived);
    if (tab === 'SERVICES') {
      const avg = active.length > 0 ? active.reduce((s, i) => s + num(i.price), 0) / active.length : 0;
      const categories = new Set(active.map((i) => (i.category || 'General').trim())).size;
      return { isServices: true as const, count: active.length, archived: scoped.length - active.length, avg, categories };
    }
    const low = active.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock)).length;
    const retail = active.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * num(i.price), 0);
    const cost = active.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * num(i.cost_price), 0);
    return { isServices: false as const, count: active.length, low, retail, cost };
  }, [scoped, tab]);

  const isServicesTab = tab === 'SERVICES';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory & Service"
        title="Inventory"
        description="Browse products, stock levels, cost prices, margins, and car wash services."
        icon={isServicesTab ? Wrench : Package}
        dark
        actions={
          <button
            type="button"
            onClick={loadInventory}
            disabled={loading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C] disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadInventory} className="font-bold underline">Try again</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setShowLow(false); setPage(1); }}
            className={`min-h-[40px] rounded-full px-4 text-[11px] font-bold uppercase tracking-wider transition ${
              tab === t.id ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {stats.isServices ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DarkStatCard icon={Wrench} label="Active Services" value={String(stats.count)} accent />
          <LightStatCard icon={Wrench} label="Archived Services" value={String(stats.archived)} />
          <LightStatCard icon={Wrench} label="Average Price" value={fmtKES(stats.avg)} />
          <LightStatCard icon={Wrench} label="Categories" value={String(stats.categories)} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DarkStatCard icon={Package} label="Active Products" value={String(stats.count)} />
          <LightStatCard icon={AlertTriangle} label="Low Stock" value={String(stats.low)} accent={stats.low > 0} />
          <DarkStatCard icon={Package} label="Retail Value" value={fmtKES(stats.retail)} accent />
          <LightStatCard icon={Package} label="Cost Value" value={fmtKES(stats.cost)} />
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-zinc-900">{isServicesTab ? 'Service List' : 'Product Catalogue'}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                placeholder={isServicesTab ? 'Search services...' : 'Search name, category, barcode...'}
                className="h-10 w-64 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FF6A00]"
              />
            </div>
            {!isServicesTab && (
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700">
                <input type="checkbox" checked={showLow} onChange={(e) => { setShowLow(e.target.checked); setPage(1); }} className="accent-[#FF6A00]" />
                Low stock only
              </label>
            )}
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700">
              <input type="checkbox" checked={showArchived} onChange={(e) => { setShowArchived(e.target.checked); setPage(1); }} className="accent-[#FF6A00]" />
              Show archived
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">{isServicesTab ? 'Service' : 'Product'}</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">{isServicesTab ? 'Type' : 'Area'}</th>
                <th className="px-5 py-3 text-right">Price</th>
                <th className="px-5 py-3 text-right">Cost</th>
                <th className="px-5 py-3 text-right">Margin</th>
                {!isServicesTab && <th className="px-5 py-3 text-right">In Stock</th>}
                {!isServicesTab && <th className="px-5 py-3 text-right">Min</th>}
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={isServicesTab ? 7 : 9} className="px-5 py-10 text-center text-zinc-500">Loading inventory…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan={isServicesTab ? 7 : 9} className="px-5 py-10 text-center text-zinc-500">{MESSAGES.emptyInventory}</td></tr>
              ) : (
                visible.map((p) => {
                  const low = !isServicesTab && p.track_stock !== false && num(p.stock_level) <= num(p.min_stock);
                  const missing = costMissing(p);
                  const margin = marginPct(p);
                  return (
                    <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {p.image_url?.trim() ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image_url} alt={p.name} className="h-8 w-8 rounded-lg border border-zinc-200 bg-white object-contain" />
                          ) : null}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-900">{p.name}</p>
                            {p.barcode && <p className="text-[11px] text-zinc-400">{p.barcode}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-zinc-600">{p.category || '—'}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                          {isServicesTab ? p.service_type || 'CARWASH' : p.unit || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(num(p.price))}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-zinc-500">{missing ? '—' : fmtKES(num(p.cost_price))}</td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {margin == null ? <span className="text-xs text-zinc-400">—</span> : <span className={margin < 0 ? 'font-bold text-red-600' : 'text-zinc-700'}>{margin.toFixed(1)}%</span>}
                      </td>
                      {!isServicesTab && (
                        <td className={`px-5 py-3 text-right font-semibold tabular-nums ${low ? 'text-[#C2410C]' : 'text-zinc-900'}`}>
                          {p.track_stock === false ? '—' : num(p.stock_level)}
                        </td>
                      )}
                      {!isServicesTab && (
                        <td className="px-5 py-3 text-right tabular-nums text-zinc-500">
                          {p.track_stock === false ? '—' : num(p.min_stock)}
                        </td>
                      )}
                      <td className="px-5 py-3">
                        {p.archived ? (
                          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">Archived</span>
                        ) : low ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                            <AlertTriangle className="h-3 w-3" /> Low
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Active</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          <span>Showing {visible.length} of {filtered.length} items (page {safePage} of {totalPages})</span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
