'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, Car, Clock, Coffee, Lightbulb, Package, ShoppingCart, Store, Users } from 'lucide-react';

type OrderRow = {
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
type InvRow = { id: string; name: string; stock_level: number | null; min_stock: number | null; unit: string | null; archived: boolean | null; track_stock: boolean | null; price: number | null; cost_price: number | null };
type StaffRow = { id: string; display_name: string | null; role: string | null; status: string | null; account_type: string | null; email: string | null };
type CommissionRow = { commission_amount: number | null; status: string | null };

type InsightSeverity = 'high' | 'medium' | 'low';
type Insight = { id: string; severity: InsightSeverity; title: string; detail: string };

const SEVERITY_RANK: Record<InsightSeverity, number> = { high: 0, medium: 1, low: 2 };

export default function DashboardPage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inventory, setInventory] = useState<InvRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [commissions, setCommissions] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [ordersRes, invRes, staffRes, commRes] = await Promise.all([
          supabase.from('orders').select('id,type,status,total,timestamp_ms,created_at,payment_method,cashier_name,department').order('timestamp_ms', { ascending: false }).limit(1000),
          supabase.from('inventory').select('id,name,stock_level,min_stock,unit,archived,track_stock,price,cost_price').eq('archived', false),
          supabase.from('profiles').select('id,display_name,role,status,account_type,email').neq('account_type', 'CLIENT'),
          supabase.from('carwash_commission_ledger').select('commission_amount,status,entry_type,attendant_name,created_at').limit(2000),
        ]);
        if (ordersRes.error) throw ordersRes.error;
        if (invRes.error) throw invRes.error;
        if (staffRes.error) throw staffRes.error;
        if (!mounted) return;
        setOrders((ordersRes.data || []) as OrderRow[]);
        setInventory((invRes.data || []) as InvRow[]);
        setStaff((staffRes.data || []) as StaffRow[]);
        setCommissions((commRes.data || []) as CommissionRow[]);
        if (commRes.error) console.warn('commission load warning', commRes.error.message);
      } catch (e: unknown) {
        if (!mounted) return;
        setError(e instanceof Error ? e.message : 'Failed to load dashboard data.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [supabase]);

  const data = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86_400_000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const paid = orders.filter(o => o.status === 'PAID');
    const totalSales = paid.reduce((s, o) => s + num(o.total), 0);
    const todaySales = paid.filter(o => num(o.timestamp_ms) >= startOfToday).reduce((s, o) => s + num(o.total), 0);
    const yesterdaySales = paid.filter(o => {
      const t = num(o.timestamp_ms);
      return t >= startOfYesterday && t < startOfToday;
    }).reduce((s, o) => s + num(o.total), 0);
    const monthSales = paid.filter(o => num(o.timestamp_ms) >= startOfMonth).reduce((s, o) => s + num(o.total), 0);

    const byType = (type: string) => paid.filter(o => o.type === type).reduce((s, o) => s + num(o.total), 0);
    const todayByType = (type: string) => paid.filter(o => o.type === type && num(o.timestamp_ms) >= startOfToday).reduce((s, o) => s + num(o.total), 0);

    const lowStock = inventory.filter(i => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock));
    const stockRetailValue = inventory.reduce((s, i) => s + num(i.stock_level) * num(i.price), 0);
    const negativeStockCount = inventory.filter(i => num(i.stock_level) < 0).length;
    const missingCostCount = inventory.filter(i => i.cost_price == null || num(i.cost_price) === 0).length;
    const pendingCommission = commissions.filter(c => c.status === 'POSTED').reduce((s, c) => s + num(c.commission_amount), 0);

    const unitSales: Record<string, number> = {};
    for (const o of paid) {
      const unit = o.type || o.department || 'UNCATEGORISED';
      unitSales[unit] = (unitSales[unit] || 0) + num(o.total);
    }
    const topUnit = Object.entries(unitSales).sort((a, b) => b[1] - a[1])[0];

    return {
      now,
      totalSales, todaySales, yesterdaySales, monthSales, byType, todayByType,
      lowStock, stockRetailValue, negativeStockCount, missingCostCount, pendingCommission,
      recent: orders.slice(0, 8), paidCount: paid.length,
      topUnit,
    };
  }, [orders, inventory, commissions]);

  const insights = useMemo<Insight[]>(() => {
    const result: Insight[] = [];

    // Rule 1: restock (severity high when anything is already at/below minimum).
    if (data.lowStock.length > 0) {
      const names = data.lowStock.slice(0, 3).map(i => i.name).join(', ');
      result.push({
        id: 'restock',
        severity: data.lowStock.length > 3 ? 'high' : 'medium',
        title: `${data.lowStock.length} item${data.lowStock.length === 1 ? '' : 's'} need restocking`,
        detail: names ? `At or below minimum: ${names}${data.lowStock.length > 3 ? `, +${data.lowStock.length - 3} more` : ''}.` : 'Tracked products are at or below their minimum stock level.',
      });
    }

    // Rule 2: top-selling unit by paid revenue (severity low — informational).
    if (data.topUnit && num(data.topUnit[1]) > 0) {
      result.push({
        id: 'top-unit',
        severity: 'low',
        title: `Top selling: ${data.topUnit[0]}`,
        detail: `${fmtKES(num(data.topUnit[1]))} in paid revenue across loaded orders.`,
      });
    }

    // Rule 3: low sales vs previous day (severity high when today is materially below yesterday).
    if (num(data.yesterdaySales) > 0 && num(data.todaySales) < num(data.yesterdaySales)) {
      const drop = num(data.yesterdaySales) - num(data.todaySales);
      const pct = (drop / num(data.yesterdaySales)) * 100;
      result.push({
        id: 'sales-drop',
        severity: pct >= 30 ? 'high' : 'medium',
        title: 'Sales lower than yesterday',
        detail: `Today ${fmtKES(data.todaySales)} vs yesterday ${fmtKES(data.yesterdaySales)} (${pct.toFixed(0)}% lower so far).`,
      });
    }

    return result.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]).slice(0, 2);
  }, [data]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Overview</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">Live business performance from Supabase records.</p>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Banknote} label="Total Sales (Paid)" value={fmtKES(data.totalSales)} sub={`${data.paidCount} paid transactions`} />
            <StatCard icon={Clock} label="Today's Sales" value={fmtKES(data.todaySales)} sub="Since midnight" accent />
            <StatCard icon={ShoppingCart} label="This Month" value={fmtKES(data.monthSales)} sub="Calendar month to date" />
            <StatCard icon={Package} label="Inventory (Retail Value)" value={fmtKES(data.stockRetailValue)} sub={`${inventory.length} active products`} />
          </div>

          {/* Deterministic, rule-based insights (no AI/API). */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#F97316]" />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-900">Insights</h2>
              <span className="ml-auto text-[11px] text-zinc-400">Rule-based from live data</span>
            </div>
            {insights.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center text-sm text-zinc-500">No actionable insights from the loaded data.</p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {insights.map((insight) => (
                  <div key={insight.id} className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
                    <div className="flex items-start gap-3">
                      <span className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${insight.severity === 'high' ? 'bg-red-50 text-red-600' : insight.severity === 'medium' ? 'bg-amber-50 text-amber-700' : 'bg-orange-50 text-[#F97316]'}`}>
                        {insight.severity === 'high' ? <AlertTriangle className="h-3.5 w-3.5" /> : insight.severity === 'medium' ? <ArrowDownRight className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900">{insight.title}</p>
                        <p className="mt-1 text-xs leading-5 text-zinc-600">{insight.detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <UnitCard icon={Coffee} label="Lounge" total={data.byType('LOUNGE')} today={data.todayByType('LOUNGE')} />
            <UnitCard icon={Car} label="Car Wash" total={data.byType('CARWASH')} today={data.todayByType('CARWASH')} />
            <UnitCard icon={Store} label="Retail Shop" total={data.byType('STORE')} today={data.todayByType('STORE')} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-zinc-500" /> Staff</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-zinc-900">{staff.length}</p>
                <p className="mt-1 text-xs text-zinc-500">Staff accounts (excluding clients)</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Banknote className="h-4 w-4 text-zinc-500" /> Commission Ledger (Net Posted)</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-zinc-900">{fmtKES(data.pendingCommission)}</p>
                <p className="mt-1 text-xs text-zinc-500">From carwash_commission_ledger (POSTED)</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Low Stock Alerts</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-zinc-900">{data.lowStock.length}</p>
                <p className="mt-1 text-xs text-zinc-500">Products at or below minimum stock</p>
              </CardContent>
            </Card>
          </div>

          {(data.negativeStockCount > 0 || data.missingCostCount > 0) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs">
                  Data quality notice: {data.negativeStockCount} product(s) have negative stock and {data.missingCostCount} have missing/zero cost price (margin unavailable). Values are displayed as recorded.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader><CardTitle>Recent Transactions</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead><tr className="border-y border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-3 font-semibold">Time</th><th className="px-5 py-3 font-semibold">Type</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Cashier</th><th className="px-5 py-3 font-semibold text-right">Total</th>
                    </tr></thead>
                    <tbody>
                      {data.recent.map((o) => (
                        <tr key={o.id} className="border-b border-zinc-100 last:border-0">
                          <td className="px-5 py-3 text-zinc-600">{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                          <td className="px-5 py-3"><span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{o.type}</span></td>
                          <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                          <td className="px-5 py-3 text-zinc-600">{o.cashier_name || '—'}</td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-zinc-900">{fmtKES(num(o.total))}</td>
                        </tr>
                      ))}
                      {data.recent.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-sm text-zinc-500">No transactions found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader><CardTitle>Low Stock Items</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead><tr className="border-y border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Unit</th><th className="px-5 py-3 font-semibold text-right">Stock</th><th className="px-5 py-3 font-semibold text-right">Min</th>
                    </tr></thead>
                    <tbody>
                      {data.lowStock.slice(0, 8).map((p: InvRow) => (
                        <tr key={p.id} className="border-b border-zinc-100 last:border-0">
                          <td className="px-5 py-3 text-zinc-800">{p.name}</td>
                          <td className="px-5 py-3 text-zinc-500">{p.unit || '—'}</td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-amber-700">{num(p.stock_level)}</td>
                          <td className="px-5 py-3 text-right tabular-nums text-zinc-500">{num(p.min_stock)}</td>
                        </tr>
                      ))}
                      {data.lowStock.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-sm text-zinc-500">No low-stock items.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, accent }: { icon: any; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
            <p className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${accent ? 'text-primary' : 'text-zinc-900'}`}>{value}</p>
            <p className="mt-1 text-xs text-zinc-500">{sub}</p>
          </div>
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${accent ? 'bg-orange-50 text-[#F97316]' : 'bg-zinc-100 text-zinc-600'}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function UnitCard({ icon: Icon, label, total, today }: { icon: any; label: string; total: number; today: number }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Icon className="h-4 w-4 text-[#F97316]" /> {label}</CardTitle></CardHeader>
      <CardContent>
        <p className="text-2xl font-bold tabular-nums text-zinc-900">{fmtKES(total)}</p>
        <p className="mt-1 text-xs text-zinc-500">Today: <span className="font-medium tabular-nums text-zinc-700">{fmtKES(today)}</span></p>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    VOIDED: 'bg-red-50 text-red-700 border-red-200',
    REFUNDED: 'bg-red-50 text-red-700 border-red-200',
  };
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status] || 'bg-zinc-100 text-zinc-600 border-zinc-200'}`}>{status}</span>;
}
