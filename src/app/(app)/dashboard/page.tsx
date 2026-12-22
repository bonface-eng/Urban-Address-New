'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Car,
  Clock,
  Coffee,
  LayoutDashboard,
  Lightbulb,
  Package,
  Printer,
  RefreshCcw,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { friendlyError } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import {
  formatActiveFilterSummary,
  getPeriodBounds,
  matchesStation,
  type StationFilter,
} from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { buildReceiptFromOrder, type StoredOrderLike } from '@/lib/receipt-builder';
import type { ReceiptData } from '@/lib/receipt-utils';
import { ReceiptDialog } from '@/components/pos/receipt-dialog';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type OrderRow = StoredOrderLike & {
  id: string;
  type: string;
  status: string;
  total: number | null;
  timestamp_ms: number | null;
  created_at: string | null;
  payment_method: string | null;
  cashier_name: string | null;
  department: string | null;
};

type InventoryRow = {
  id: string;
  name: string;
  stock_level: number | null;
  min_stock: number | null;
  unit: string | null;
  archived: boolean | null;
  track_stock: boolean | null;
  price: number | null;
  cost_price: number | null;
};

type StaffRow = {
  id: string;
  role: string | null;
  account_type: string | null;
};

type CommissionRow = {
  commission_amount: number | null;
  status: string | null;
};

type InsightSeverity = 'high' | 'medium' | 'low';
type Insight = { id: string; severity: InsightSeverity; title: string; detail: string };

const SEVERITY_RANK: Record<InsightSeverity, number> = { high: 0, medium: 1, low: 2 };

export default function DashboardPage() {
  const supabase = getSupabaseBrowserClient();
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'TODAY',
    defaultStation: 'ALL',
  });
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [commissions, setCommissions] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  function openReceipt(order: OrderRow) {
    try {
      setActiveReceipt(buildReceiptFromOrder(order, { isReprint: order.status === 'PAID' }));
      setReceiptOpen(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load this receipt. Please try again.", 'DASHBOARD_RECEIPT'));
    }
  }

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bounds = getPeriodBounds(period);
      const yBounds = getPeriodBounds('YESTERDAY');
      const fetchStartMs =
        bounds.period === 'TODAY' && yBounds.startMs !== null
          ? yBounds.startMs
          : bounds.startMs;

      let ordersQuery = supabase
        .from('orders')
        .select('id,type,job_type,status,total,discount,tax,tip,timestamp_ms,created_at,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_name,attendant_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,department,items')
        .order('timestamp_ms', { ascending: false })
        .limit(2000);
      if (fetchStartMs !== null) ordersQuery = ordersQuery.gte('timestamp_ms', fetchStartMs);
      if (bounds.endMs !== null) ordersQuery = ordersQuery.lte('timestamp_ms', bounds.endMs);
      if (station !== 'ALL') ordersQuery = ordersQuery.eq('type', station);

      let invQuery = supabase
        .from('inventory')
        .select('id,name,stock_level,min_stock,unit,archived,track_stock,price,cost_price')
        .eq('archived', false)
        .limit(2000);
      if (station !== 'ALL') invQuery = invQuery.eq('unit', station);

      let commQuery = supabase
        .from('carwash_commission_ledger')
        .select('commission_amount,status,created_at')
        .limit(2000);
      if (bounds.startIso) commQuery = commQuery.gte('created_at', bounds.startIso);
      if (bounds.endIso) commQuery = commQuery.lte('created_at', bounds.endIso);

      const [ordersRes, invRes, staffRes, commRes] = await Promise.all([
        ordersQuery,
        invQuery,
        supabase
          .from('profiles')
          .select('id,role,account_type,assigned_units')
          .neq('account_type', 'CLIENT')
          .limit(500),
        commQuery,
      ]);
      if (ordersRes.error) throw ordersRes.error;
      if (invRes.error) throw invRes.error;
      if (staffRes.error) throw staffRes.error;
      setOrders((ordersRes.data || []) as OrderRow[]);
      setInventory((invRes.data || []) as InventoryRow[]);
      const rawStaff = (staffRes.data || []) as Array<StaffRow & { assigned_units?: string[] | null }>;
      setStaff(station === 'ALL' ? rawStaff : rawStaff.filter((s) => matchesStation(s.assigned_units, station)));
      setCommissions((commRes.data || []) as CommissionRow[]);
      if (commRes.error) {
        console.warn('[DASHBOARD_COMMISSION_WARNING]', commRes.error.message);
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your dashboard summary right now. Please try again.", 'DASHBOARD_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, period, station]);

  useEffect(() => {
    if (!hydrated) return;
    loadDashboard();
  }, [loadDashboard, hydrated]);

  useRealtimeTable({ table: 'orders', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard });
  useRealtimeTable({ table: 'inventory', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard });
  useRealtimeTable({ table: 'carwash_commission_ledger', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard });

  const data = useMemo(() => {
    const bounds = getPeriodBounds(period);
    const yBounds = getPeriodBounds('YESTERDAY');
    const inPeriod = (o: OrderRow) => {
      if (bounds.period === 'ALL_TIME') return true;
      const ms = num(o.timestamp_ms) || (o.created_at ? Date.parse(o.created_at) : 0);
      if (!ms) return false;
      return (bounds.startMs === null || ms >= bounds.startMs) && (bounds.endMs === null || ms <= bounds.endMs);
    };
    const inYesterday = (o: OrderRow) => {
      const ms = num(o.timestamp_ms) || (o.created_at ? Date.parse(o.created_at) : 0);
      return Boolean(ms && yBounds.startMs !== null && yBounds.endMs !== null && ms >= yBounds.startMs && ms <= yBounds.endMs);
    };

    const periodOrders = orders.filter(inPeriod);
    const paid = periodOrders.filter((o) => o.status === 'PAID');
    const totalSales = paid.reduce((s, o) => s + num(o.total), 0);
    const yesterdaySales = orders.filter((o) => o.status === 'PAID' && inYesterday(o)).reduce((s, o) => s + num(o.total), 0);
    const averageSale = paid.length > 0 ? totalSales / paid.length : 0;

    const byType = (type: StationFilter | string) => paid.filter((o) => o.type === type).reduce((s, o) => s + num(o.total), 0);
    const countByType = (type: string) => paid.filter((o) => o.type === type).length;

    const lowStock = inventory.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock));
    const stockRetailValue = inventory.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * num(i.price), 0);
    const postedCommission =
      station === 'ALL' || station === 'CARWASH'
        ? commissions.filter((c) => c.status === 'POSTED').reduce((s, c) => s + num(c.commission_amount), 0)
        : 0;

    const unitSales: Record<string, number> = {};
    for (const o of paid) {
      const unit = o.type || o.department || 'OTHER';
      unitSales[unit] = (unitSales[unit] || 0) + num(o.total);
    }
    const topUnit = Object.entries(unitSales).sort((a, b) => b[1] - a[1])[0];

    return {
      totalSales,
      averageSale,
      yesterdaySales,
      byType,
      countByType,
      lowStock,
      stockRetailValue,
      postedCommission,
      recent: periodOrders.slice(0, 8),
      paidCount: paid.length,
      topUnit,
    };
  }, [orders, inventory, commissions, period, station]);

  const insights = useMemo<Insight[]>(() => {
    const result: Insight[] = [];
    if (data.lowStock.length > 0) {
      const names = data.lowStock.slice(0, 3).map((i) => i.name).join(', ');
      result.push({
        id: 'restock',
        severity: data.lowStock.length > 3 ? 'high' : 'medium',
        title: `${data.lowStock.length} item${data.lowStock.length === 1 ? '' : 's'} need restocking`,
        detail: `Running low: ${names}${data.lowStock.length > 3 ? `, +${data.lowStock.length - 3} more` : ''}.`,
      });
    }
    if (data.topUnit && num(data.topUnit[1]) > 0) {
      result.push({
        id: 'top-unit',
        severity: 'low',
        title: `Top department: ${data.topUnit[0]}`,
        detail: `${fmtKES(num(data.topUnit[1]))} in paid sales (${filterSummary}).`,
      });
    }
    if (period === 'TODAY' && num(data.yesterdaySales) > 0 && num(data.totalSales) < num(data.yesterdaySales)) {
      const drop = num(data.yesterdaySales) - num(data.totalSales);
      const pct = (drop / num(data.yesterdaySales)) * 100;
      result.push({
        id: 'sales-drop',
        severity: pct >= 30 ? 'high' : 'medium',
        title: 'Sales trailing yesterday',
        detail: `Today ${fmtKES(data.totalSales)} vs yesterday ${fmtKES(data.yesterdaySales)} (${pct.toFixed(0)}% lower so far).`,
      });
    }
    return result.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]).slice(0, 2);
  }, [data, period, filterSummary]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Overview · ${filterSummary}`}
        title="Dashboard"
        description={`Snapshot for ${filterSummary} (Africa/Nairobi time).`}
        icon={LayoutDashboard}
        dark
        actions={
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm shadow-primary/30 transition hover:bg-primary/90 disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      <PeriodStationBar
        period={period}
        station={station}
        onPeriodChange={setPeriod}
        onStationChange={setStation}
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard} className="font-bold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:grid-cols-4">
            <DarkStatCard icon={Clock} label="Paid Sales" value={fmtKES(data.totalSales)} sub={`${filterSummary} · ${data.paidCount} paid`} accent />
            <LightStatCard icon={Banknote} label="Average Sale" value={fmtKES(data.averageSale)} sub="Per paid transaction" />
            <DarkStatCard icon={ShoppingCart} label="Completed Orders" value={String(data.paidCount)} sub={filterSummary} />
            <LightStatCard icon={Package} label="Stock Retail Value" value={fmtKES(data.stockRetailValue)} sub={`${inventory.length} active products`} />
          </div>

          {/* Quick highlights */}
          <div className="rounded-2xl border border-accent/40 bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-primary" />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">Daily Highlights</h2>
            </div>
            {insights.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted-foreground">
                Everything looks on track right now.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2 3xl:grid-cols-3 4xl:grid-cols-4">
                {insights.map((insight) => (
                  <div key={insight.id} className="rounded-xl border border-accent/40 bg-secondary p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          insight.severity === 'high'
                            ? 'bg-destructive/15 text-destructive'
                              : insight.severity === 'medium'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-card text-primary ring-1 ring-accent/40'
                        }`}
                      >
                        {insight.severity === 'high' ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : insight.severity === 'medium' ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground">{insight.title}</p>
                        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{insight.detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <DepartmentCard icon={Coffee} label="Lounge" total={data.byType('LOUNGE')} salesCount={data.countByType('LOUNGE')} periodLabel={filterSummary} href="/pos/lounge" />
            <DepartmentCard icon={Car} label="Car Wash" total={data.byType('CARWASH')} salesCount={data.countByType('CARWASH')} periodLabel={filterSummary} href="/pos/carwash" />
            <DepartmentCard icon={Store} label="Retail Shop" total={data.byType('STORE')} salesCount={data.countByType('STORE')} periodLabel={filterSummary} href="/pos/store" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <LightStatCard icon={Users} label="Team Members" value={String(staff.length)} sub={station === 'ALL' ? 'Active & pending staff accounts' : `Assigned to ${station}`} />
            <DarkStatCard icon={Banknote} label="Posted Commissions" value={fmtKES(data.postedCommission)} sub={`Car wash · ${filterSummary}`} />
            <LightStatCard icon={AlertTriangle} label="Low Stock Items" value={String(data.lowStock.length)} sub="At or below minimum level" accent={data.lowStock.length > 0} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="text-sm font-bold text-foreground">Recent Sales</h2>
                <Link href="/sales" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">Date & Time</th>
                      <th className="px-5 py-3">Department</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((o) => (
                      <tr key={o.id} className="border-b border-border last:border-0 hover:bg-secondary/50">
                        <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                        <td className="px-5 py-3"><span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-bold text-primary">{o.type}</span></td>
                        <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-foreground">{fmtKES(num(o.total))}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openReceipt(o)}
                            aria-label={`View receipt for order #${o.id.slice(0, 8).toUpperCase()}`}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-accent/40 bg-card px-2.5 text-[11px] font-bold text-primary transition hover:bg-accent/20"
                          >
                            <Printer className="h-3 w-3 text-primary" /> Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                    {data.recent.length === 0 && (
                      <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-muted-foreground">No sales for this period yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="text-sm font-bold text-foreground">Low Stock Watchlist</h2>
                <Link href="/inventory" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary">
                  Open inventory <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">Item</th>
                      <th className="px-5 py-3">Area</th>
                      <th className="px-5 py-3 text-right">In Stock</th>
                      <th className="px-5 py-3 text-right">Minimum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lowStock.slice(0, 8).map((p) => (
                      <tr key={p.id} className="border-b border-border last:border-0 hover:bg-secondary/50">
                        <td className="px-5 py-3 font-medium text-foreground">{p.name}</td>
                        <td className="px-5 py-3 text-muted-foreground">{p.unit || '—'}</td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-primary">{num(p.stock_level)}</td>
                        <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">{num(p.min_stock)}</td>
                      </tr>
                    ))}
                    {data.lowStock.length === 0 && (
                      <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-muted-foreground">All tracked items are well stocked.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      <ReceiptDialog
        data={activeReceipt}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}

function DepartmentCard({
  icon: Icon,
  label,
  total,
  salesCount,
  periodLabel,
  href,
}: {
  icon: React.ElementType;
  label: string;
  total: number;
  salesCount: number;
  periodLabel: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-accent/40 bg-secondary p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg hover:shadow-primary/5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
            <Icon className="h-5 w-5" />
          </div>
          <span className="text-sm font-bold text-foreground">{label}</span>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <p className="mt-4 text-2xl font-bold tabular-nums text-foreground">{fmtKES(total)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{periodLabel}: <span className="font-bold tabular-nums text-primary">{salesCount} paid sale{salesCount === 1 ? '' : 's'}</span></p>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-accent/20 text-primary border-accent/40',
    CANCELLED: 'bg-muted text-muted-foreground border-border',
    VOIDED: 'bg-destructive/10 text-destructive border-destructive/20',
    REFUNDED: 'bg-destructive/10 text-destructive border-destructive/20',
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles[status] || 'border-border bg-muted text-muted-foreground'}`}>
      {status}
    </span>
  );
}
