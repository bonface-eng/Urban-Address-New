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
import { fmtDate, fmtKES, nairobiIsoDate, num } from '@/lib/utils';
import { friendlyError } from '@/lib/messages';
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
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [commissions, setCommissions] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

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
      const [ordersRes, invRes, staffRes, commRes] = await Promise.all([
        supabase
          .from('orders')
          .select('id,type,job_type,status,total,discount,tax,tip,timestamp_ms,created_at,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_name,attendant_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,department,items')
          .order('timestamp_ms', { ascending: false })
          .limit(1000),
        supabase
          .from('inventory')
          .select('id,name,stock_level,min_stock,unit,archived,track_stock,price,cost_price')
          .eq('archived', false)
          .limit(2000),
        supabase
          .from('profiles')
          .select('id,role,account_type')
          .neq('account_type', 'CLIENT')
          .limit(500),
        supabase
          .from('carwash_commission_ledger')
          .select('commission_amount,status')
          .limit(2000),
      ]);
      if (ordersRes.error) throw ordersRes.error;
      if (invRes.error) throw invRes.error;
      if (staffRes.error) throw staffRes.error;
      setOrders((ordersRes.data || []) as OrderRow[]);
      setInventory((invRes.data || []) as InventoryRow[]);
      setStaff((staffRes.data || []) as StaffRow[]);
      setCommissions((commRes.data || []) as CommissionRow[]);
      if (commRes.error) {
        console.warn('[DASHBOARD_COMMISSION_WARNING]', commRes.error.message);
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your dashboard summary right now. Please try again.", 'DASHBOARD_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const data = useMemo(() => {
    const todayIso = nairobiIsoDate(new Date());
    const monthPrefix = todayIso.slice(0, 7);
    const yesterdayIso = nairobiIsoDate(new Date(Date.now() - 86_400_000));

    const orderDateIso = (o: OrderRow) => {
      const ms = num(o.timestamp_ms);
      if (ms > 0) return nairobiIsoDate(new Date(ms));
      if (o.created_at) return nairobiIsoDate(new Date(o.created_at));
      return '';
    };

    const paid = orders.filter((o) => o.status === 'PAID');
    const totalSales = paid.reduce((s, o) => s + num(o.total), 0);
    const todaySales = paid.filter((o) => orderDateIso(o) === todayIso).reduce((s, o) => s + num(o.total), 0);
    const yesterdaySales = paid.filter((o) => orderDateIso(o) === yesterdayIso).reduce((s, o) => s + num(o.total), 0);
    const monthSales = paid.filter((o) => orderDateIso(o).startsWith(monthPrefix)).reduce((s, o) => s + num(o.total), 0);

    const byType = (type: string) => paid.filter((o) => o.type === type).reduce((s, o) => s + num(o.total), 0);
    const todayByType = (type: string) =>
      paid.filter((o) => o.type === type && orderDateIso(o) === todayIso).reduce((s, o) => s + num(o.total), 0);

    const lowStock = inventory.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock));
    const stockRetailValue = inventory.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * num(i.price), 0);
    const postedCommission = commissions
      .filter((c) => c.status === 'POSTED')
      .reduce((s, c) => s + num(c.commission_amount), 0);

    const unitSales: Record<string, number> = {};
    for (const o of paid) {
      const unit = o.type || o.department || 'OTHER';
      unitSales[unit] = (unitSales[unit] || 0) + num(o.total);
    }
    const topUnit = Object.entries(unitSales).sort((a, b) => b[1] - a[1])[0];

    return {
      totalSales,
      todaySales,
      yesterdaySales,
      monthSales,
      byType,
      todayByType,
      lowStock,
      stockRetailValue,
      postedCommission,
      recent: orders.slice(0, 8),
      paidCount: paid.length,
      topUnit,
    };
  }, [orders, inventory, commissions]);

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
        detail: `${fmtKES(num(data.topUnit[1]))} in paid sales across recent orders.`,
      });
    }
    if (num(data.yesterdaySales) > 0 && num(data.todaySales) < num(data.yesterdaySales)) {
      const drop = num(data.yesterdaySales) - num(data.todaySales);
      const pct = (drop / num(data.yesterdaySales)) * 100;
      result.push({
        id: 'sales-drop',
        severity: pct >= 30 ? 'high' : 'medium',
        title: 'Sales trailing yesterday',
        detail: `Today ${fmtKES(data.todaySales)} vs yesterday ${fmtKES(data.yesterdaySales)} (${pct.toFixed(0)}% lower so far).`,
      });
    }
    return result.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]).slice(0, 2);
  }, [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Your daily snapshot across the lounge, retail shop, and car wash."
        icon={LayoutDashboard}
        dark
        actions={
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C] disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard} className="font-bold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DarkStatCard icon={Clock} label="Today's Sales" value={fmtKES(data.todaySales)} sub="Since midnight (Nairobi time)" accent />
            <LightStatCard icon={Banknote} label="Total Paid Sales" value={fmtKES(data.totalSales)} sub={`${data.paidCount} paid sales`} />
            <DarkStatCard icon={ShoppingCart} label="This Month" value={fmtKES(data.monthSales)} sub="Month to date" />
            <LightStatCard icon={Package} label="Stock Retail Value" value={fmtKES(data.stockRetailValue)} sub={`${inventory.length} active products`} />
          </div>

          {/* Quick highlights */}
          <div className="rounded-2xl border border-[#FFEDD5] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#FF6A00]" />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-900">Daily Highlights</h2>
            </div>
            {insights.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-4 py-6 text-center text-sm text-zinc-500">
                Everything looks on track right now.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {insights.map((insight) => (
                  <div key={insight.id} className="rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          insight.severity === 'high'
                            ? 'bg-red-100 text-red-700'
                            : insight.severity === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-white text-[#FF6A00] ring-1 ring-[#FED7AA]'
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
                        <p className="text-sm font-bold text-zinc-900">{insight.title}</p>
                        <p className="mt-0.5 text-xs leading-5 text-zinc-600">{insight.detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <DepartmentCard icon={Coffee} label="Lounge" total={data.byType('LOUNGE')} today={data.todayByType('LOUNGE')} href="/pos/lounge" />
            <DepartmentCard icon={Car} label="Car Wash" total={data.byType('CARWASH')} today={data.todayByType('CARWASH')} href="/pos/carwash" />
            <DepartmentCard icon={Store} label="Retail Shop" total={data.byType('STORE')} today={data.todayByType('STORE')} href="/pos/store" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <LightStatCard icon={Users} label="Team Members" value={String(staff.length)} sub="Active & pending staff accounts" />
            <DarkStatCard icon={Banknote} label="Posted Commissions" value={fmtKES(data.postedCommission)} sub="Car wash commission total" />
            <LightStatCard icon={AlertTriangle} label="Low Stock Items" value={String(data.lowStock.length)} sub="At or below minimum level" accent={data.lowStock.length > 0} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
                <h2 className="text-sm font-bold text-zinc-900">Recent Sales</h2>
                <Link href="/sales" className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6A00] hover:text-[#C2410C]">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      <th className="px-5 py-3">Date & Time</th>
                      <th className="px-5 py-3">Department</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((o) => (
                      <tr key={o.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                        <td className="px-5 py-3 whitespace-nowrap text-zinc-600">{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                        <td className="px-5 py-3"><span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]">{o.type}</span></td>
                        <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-zinc-900">{fmtKES(num(o.total))}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openReceipt(o)}
                            aria-label={`View receipt for order #${o.id.slice(0, 8).toUpperCase()}`}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#FED7AA] bg-white px-2.5 text-[11px] font-bold text-[#C2410C] transition hover:bg-[#FFF7ED]"
                          >
                            <Printer className="h-3 w-3 text-[#FF6A00]" /> Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                    {data.recent.length === 0 && (
                      <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-500">Nothing here yet. Complete your first sale to see it here.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
                <h2 className="text-sm font-bold text-zinc-900">Low Stock Watchlist</h2>
                <Link href="/inventory" className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6A00] hover:text-[#C2410C]">
                  Open inventory <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-sm">
                  <thead>
                    <tr className="border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      <th className="px-5 py-3">Item</th>
                      <th className="px-5 py-3">Area</th>
                      <th className="px-5 py-3 text-right">In Stock</th>
                      <th className="px-5 py-3 text-right">Minimum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lowStock.slice(0, 8).map((p) => (
                      <tr key={p.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50">
                        <td className="px-5 py-3 font-medium text-zinc-800">{p.name}</td>
                        <td className="px-5 py-3 text-zinc-500">{p.unit || '—'}</td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-[#C2410C]">{num(p.stock_level)}</td>
                        <td className="px-5 py-3 text-right tabular-nums text-zinc-500">{num(p.min_stock)}</td>
                      </tr>
                    ))}
                    {data.lowStock.length === 0 && (
                      <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-zinc-500">All tracked items are well stocked.</td></tr>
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
  today,
  href,
}: {
  icon: React.ElementType;
  label: string;
  total: number;
  today: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-[#FFEDD5] bg-[#FFF9F2] p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6A00] text-white shadow-sm shadow-orange-200">
            <Icon className="h-5 w-5" />
          </div>
          <span className="text-sm font-bold text-zinc-900">{label}</span>
        </div>
        <ArrowRight className="h-4 w-4 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-[#FF6A00]" />
      </div>
      <p className="mt-4 text-2xl font-bold tabular-nums text-zinc-900">{fmtKES(total)}</p>
      <p className="mt-1 text-xs text-zinc-600">Today: <span className="font-bold tabular-nums text-[#FF6A00]">{fmtKES(today)}</span></p>
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
    CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    VOIDED: 'bg-red-50 text-red-700 border-red-200',
    REFUNDED: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles[status] || 'border-zinc-200 bg-zinc-100 text-zinc-600'}`}>
      {status}
    </span>
  );
}
