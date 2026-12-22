'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  LayoutGrid,
  List,
  Minus,
  Package,
  Plus,
  RefreshCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { mergeRealtimeRow } from '@/lib/realtime-merge';
import { ADMIN_STAFF_ROLES } from '@/lib/feature-access';
import { buildInventoryCsv } from '@/lib/inventory-validation';
import { ProductCard } from '@/components/inventory/product-card';
import { ProductEditDialog, type EditableInventoryItem } from '@/components/inventory/product-edit-dialog';
import { StockAdjustDialog } from '@/components/inventory/stock-adjust-dialog';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type InventoryItem = EditableInventoryItem;

type Tab = 'ALL' | 'LOUNGE' | 'STORE' | 'SERVICES';
type ViewMode = 'TABLE' | 'GRID';

const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'ALL', label: 'All Products' },
  { id: 'LOUNGE', label: 'Lounge' },
  { id: 'STORE', label: 'Retail Shop' },
  { id: 'SERVICES', label: 'Car Wash Services' },
];

const PAGE_SIZE = 30;

function isService(item: InventoryItem) {
  return (item.unit || '').trim().toUpperCase() === 'CARWASH';
}

function canAddStock(item: InventoryItem) {
  const unit = (item.unit || '').trim().toUpperCase();
  return unit === 'STORE' || unit === 'LOUNGE';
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('TABLE');
  const [showLow, setShowLow] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  // Edit drawer state
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Stock adjustment state
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [adjustModal, setAdjustModal] = useState<{
    item: InventoryItem;
    direction: 'ADD' | 'REDUCE';
    qty: number;
  } | null>(null);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: { user } }, invRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from('inventory')
          .select('id,name,category,price,cost_price,stock_level,min_stock,unit,department,barcode,track_stock,archived,is_active,service_type,image_url')
          .order('name', { ascending: true })
          .limit(5000),
      ]);
      if (invRes.error) throw invRes.error;
      setItems((invRes.data || []) as InventoryItem[]);

      if (user) {
        const { data: me } = await supabase
          .from('profiles')
          .select('role, is_super_admin, disabled')
          .eq('id', user.id)
          .maybeSingle();
        const role = String(me?.role || '').toUpperCase();
        setIsAdmin(
          me?.disabled !== true && (Boolean(me?.is_super_admin) || ADMIN_STAFF_ROLES.has(role)),
        );
      } else {
        setIsAdmin(false);
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load inventory right now. Please try again.", 'INVENTORY_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // Live Realtime sync across open windows/devices (merges updates without full reloads)
  useRealtimeTable<InventoryItem & Record<string, unknown>>({
    table: 'inventory',
    onChange: (payload) => {
      setItems((prev) =>
        mergeRealtimeRow(prev as Array<InventoryItem & Record<string, unknown>>, payload, {
          sortFn: (a, b) => String(a.name || '').localeCompare(String(b.name || '')),
        }) as InventoryItem[],
      );
      if (editingItem && payload.eventType === 'UPDATE' && payload.new?.id === editingItem.id) {
        setNotice(MESSAGES.conflictNotice);
      }
    },
    onRefetch: loadInventory,
  });

  const scoped = useMemo(() => {
    return items.filter((i) => {
      if (tab === 'SERVICES') return isService(i);
      if (isService(i)) return false;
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
    const active = scoped.filter((i) => !i.archived && i.is_active !== false);
    if (tab === 'SERVICES') {
      const avg = active.length > 0 ? active.reduce((s, i) => s + num(i.price), 0) / active.length : 0;
      const categories = new Set(active.map((i) => (i.category || 'General').trim())).size;
      // Car Wash services are not stock-held products. Keep stock inventory totals at zero.
      return { isServices: true as const, count: 0, archived: scoped.length - active.length, avg, categories };
    }
    const low = active.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock)).length;
    const stockTracked = active.filter((i) => i.track_stock !== false && !isService(i));
    const retail = stockTracked.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * Math.max(0, num(i.price)), 0);
    const cost = stockTracked.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * Math.max(0, num(i.cost_price)), 0);
    return { isServices: false as const, count: stockTracked.length, low, retail, cost };
  }, [scoped, tab]);

  async function submitStockChange(item: InventoryItem, delta: number, reason: string): Promise<boolean> {
    if (!isAdmin || adjustingId || (delta > 0 && !canAddStock(item))) return false;
    setError(null);
    setNotice(null);
    setAdjustError(null);

    const previous = num(item.stock_level);
    const optimistic = Math.round((previous + delta) * 100) / 100;
    if (optimistic < 0) {
      const msg = `Stock can't go below zero. Current stock is ${previous}.`;
      setAdjustError(msg);
      setError(msg);
      return false;
    }

    // Optimistic UI update
    setAdjustingId(item.id);
    setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, stock_level: optimistic } : p)));

    try {
      const res = await fetch('/api/admin/inventory/adjust-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, delta, reason }),
      });
      const body = (await res.json().catch(() => null)) as { stock_level?: number; error?: string } | null;
      if (!res.ok) {
        // Rollback on failure
        setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, stock_level: previous } : p)));
        const msg = body?.error || MESSAGES.saveFailed;
        setAdjustError(msg);
        setError(msg);
        return false;
      }
      const finalStock = body?.stock_level ?? optimistic;
      setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, stock_level: finalStock } : p)));
      setNotice(`${MESSAGES.stockUpdated} (${item.name}: ${finalStock})`);
      return true;
    } catch {
      // Rollback on network failure
      setItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, stock_level: previous } : p)));
      setAdjustError(MESSAGES.network);
      setError(MESSAGES.network);
      return false;
    } finally {
      setAdjustingId(null);
    }
  }

  function handleQuickAdd(item: InventoryItem) {
    void submitStockChange(item, 1, 'Quick restock (+1)');
  }

  function handleQuickReduce(item: InventoryItem) {
    // Reductions always open the dialog so a reason is captured.
    setAdjustError(null);
    setAdjustModal({ item, direction: 'REDUCE', qty: 1 });
  }

  function handleExportCsv() {
    if (filtered.length === 0) return;
    const csv = buildInventoryCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urban-auto-express-inventory-${tab.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice('Export saved.');
  }

  const isServicesTab = tab === 'SERVICES';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory & Service"
        title="Inventory"
        description={
          isAdmin
            ? 'Edit products, adjust stock with reasons, upload images, and export inventory.'
            : 'Browse products, stock levels, prices, and car wash services.'
        }
        icon={isServicesTab ? Wrench : Package}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || filtered.length === 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED] disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button
              type="button"
              onClick={loadInventory}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C] disabled:opacity-60"
            >
              <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        }
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadInventory} className="font-bold underline">Try again</button>
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 text-sm text-[#C2410C]">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Inventory station tabs" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => { setTab(t.id); setShowLow(false); setPage(1); }}
              className={`min-h-[44px] rounded-full px-4 text-[11px] font-bold uppercase tracking-wider transition ${
                tab === t.id ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="View layout" className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          <button
            type="button"
            aria-pressed={viewMode === 'TABLE'}
            onClick={() => setViewMode('TABLE')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
              viewMode === 'TABLE' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <List className="h-4 w-4" /> Table
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'GRID'}
            onClick={() => setViewMode('GRID')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
              viewMode === 'GRID' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <LayoutGrid className="h-4 w-4" /> Cards
          </button>
        </div>
      </div>

      {stats.isServices ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DarkStatCard icon={Package} label="Active Products" value="0" />
          <LightStatCard icon={AlertTriangle} label="Low Stock" value="0" />
          <DarkStatCard icon={Package} label="Retail Value" value={fmtKES(0)} accent />
          <LightStatCard icon={Package} label="Cost Value" value={fmtKES(0)} />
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
                className="h-11 w-64 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FF6A00]"
              />
            </div>
            {!isServicesTab && (
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700">
                <input type="checkbox" checked={showLow} onChange={(e) => { setShowLow(e.target.checked); setPage(1); }} className="accent-[#FF6A00]" />
                Low stock only
              </label>
            )}
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700">
              <input type="checkbox" checked={showArchived} onChange={(e) => { setShowArchived(e.target.checked); setPage(1); }} className="accent-[#FF6A00]" />
              Show archived
            </label>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6 5xl:grid-cols-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl border border-zinc-200 bg-[#FAF9F7]" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-zinc-500">{MESSAGES.emptyInventory}</p>
        ) : viewMode === 'GRID' ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6 5xl:grid-cols-8">
            {visible.map((p) => (
              <ProductCard
                key={p.id}
                item={p}
                isAdmin={isAdmin}
                adjusting={adjustingId === p.id}
                onEdit={setEditingItem}
                onQuickAdd={handleQuickAdd}
                onQuickReduce={handleQuickReduce}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-3">{isServicesTab ? 'Service' : 'Product'}</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">{isServicesTab ? 'Type' : 'Area'}</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-4 py-3 text-right">Margin</th>
                  {!isServicesTab && <th className="px-4 py-3 text-center">In Stock</th>}
                  {!isServicesTab && <th className="px-4 py-3 text-right">Min</th>}
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => {
                  const stock = num(p.stock_level);
                  const low = !isServicesTab && p.track_stock !== false && stock > 0 && stock <= num(p.min_stock);
                  const out = !isServicesTab && p.track_stock !== false && stock <= 0;
                  const missing = costMissing(p);
                  const margin = marginPct(p);
                  return (
                    <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {p.image_url?.trim() ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image_url} alt={p.name} loading="lazy" className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain" />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-[#FAF9F7] text-zinc-300">
                              <Package className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-900">{p.name}</p>
                            {p.barcode && <p className="font-mono text-[11px] text-zinc-400">{p.barcode}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-600">{p.category || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                          {isServicesTab ? p.service_type || 'CARWASH' : p.unit || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(num(p.price))}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-500">{missing ? '—' : fmtKES(num(p.cost_price))}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {margin == null ? <span className="text-xs text-zinc-400">—</span> : <span className={margin < 0 ? 'font-bold text-red-600' : 'text-zinc-700'}>{margin.toFixed(1)}%</span>}
                      </td>
                      {!isServicesTab && (
                        <td className="px-4 py-3">
                          {p.track_stock === false ? (
                            <span className="block text-center text-zinc-400">—</span>
                          ) : (
                            <div className="flex items-center justify-center gap-1.5">
                              {isAdmin && (
                                <button
                                  type="button"
                                  disabled={adjustingId === p.id || stock <= 0}
                                  onClick={() => handleQuickReduce(p)}
                                  aria-label={`Reduce stock for ${p.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!isAdmin || !canAddStock(p)}
                                onClick={() => {
                                  if (!isAdmin || !canAddStock(p)) return;
                                  setAdjustError(null);
                                  setAdjustModal({ item: p, direction: 'ADD', qty: 1 });
                                }}
                                title={isAdmin ? 'Click to adjust by custom quantity' : undefined}
                                className={`min-w-[2.25rem] text-center font-bold tabular-nums ${
                                  out ? 'text-red-600' : low ? 'text-[#C2410C]' : 'text-zinc-900'
                                } ${isAdmin ? 'cursor-pointer rounded px-1 hover:bg-[#FFF7ED]' : ''}`}
                              >
                                {stock}
                              </button>
                              {isAdmin && canAddStock(p) && (
                                <button
                                  type="button"
                                  disabled={adjustingId === p.id}
                                  onClick={() => handleQuickAdd(p)}
                                  aria-label={`Add stock for ${p.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                      {!isServicesTab && (
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-500">
                          {p.track_stock === false ? '—' : num(p.min_stock)}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        {p.archived ? (
                          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">Archived</span>
                        ) : out ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">Out</span>
                        ) : low ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">
                            <AlertTriangle className="h-3 w-3" /> Low
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">In Stock</span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setEditingItem(p)}
                            aria-label={`Edit ${p.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-[#FF6A00] hover:bg-[#FFF7ED] hover:text-[#C2410C]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          <span>Showing {visible.length} of {filtered.length} items (page {safePage} of {totalPages})</span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-200 px-3 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-200 px-3 font-semibold text-zinc-700 hover:bg-[#FFF7ED] disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <ProductEditDialog
        open={Boolean(editingItem)}
        item={editingItem}
        onClose={() => setEditingItem(null)}
        onSaved={(updated) => {
          setItems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          setEditingItem(null);
          setNotice(MESSAGES.productSaved);
        }}
      />

      <StockAdjustDialog
        open={Boolean(adjustModal)}
        itemName={adjustModal?.item.name || ''}
        currentStock={num(adjustModal?.item.stock_level)}
        initialDirection={adjustModal?.direction || 'ADD'}
        initialQty={adjustModal?.qty || 1}
        saving={Boolean(adjustModal && adjustingId === adjustModal.item.id)}
        error={adjustError}
        onClose={() => { setAdjustModal(null); setAdjustError(null); }}
        onConfirm={async (delta, reason) => {
          if (!adjustModal) return;
          const ok = await submitStockChange(adjustModal.item, delta, reason);
          if (ok) {
            setAdjustModal(null);
            setAdjustError(null);
          }
        }}
      />
    </div>
  );
}
