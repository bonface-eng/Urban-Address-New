'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  Car,
  CreditCard,
  Clock,
  Coffee,
  LayoutDashboard,
  Lightbulb,
  Package,
  RefreshCcw,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isFullAdmin } from '@/lib/permissions';
import { fmtKES, num } from '@/lib/utils';
import { friendlyError } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import {
  formatActiveFilterSummary,
  getPeriodBounds,
  matchesStation,
  PERIOD_OPTIONS,
  type StationFilter,
} from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import type { StoredOrderLike } from '@/lib/receipt-builder';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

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
  is_active: boolean | null;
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [assignedUnits, setAssignedUnits] = useState<string[]>([]);
  const [roleResolved, setRoleResolved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterSummary = useMemo(
    () => isAdmin ? formatActiveFilterSummary(period, station) : 'Today · Assigned station(s)',
    [period, station, isAdmin],
  );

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
      if (isAdmin && station !== 'ALL') ordersQuery = ordersQuery.eq('type', station);
      if (!isAdmin) {
        const permittedUnits = assignedUnits.map((unit) => unit.trim().toUpperCase()).filter(Boolean);
        ordersQuery = permittedUnits.length > 0 ? ordersQuery.in('type', permittedUnits) : ordersQuery.eq('type', '__NO_ASSIGNED_STATION__');
      }

      let invQuery = supabase
        .from('inventory')
        .select('id,name,stock_level,min_stock,unit,archived,track_stock,is_active,price,cost_price')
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
        isAdmin ? invQuery : Promise.resolve(null),
        isAdmin
          ? supabase.from('profiles').select('id,role,account_type,assigned_units').neq('account_type', 'CLIENT').limit(500)
          : Promise.resolve(null),
        isAdmin ? commQuery : Promise.resolve(null),
      ]);
      if (ordersRes.error) throw ordersRes.error;
      if (isAdmin && invRes?.error) throw invRes.error;
      if (isAdmin && staffRes?.error) throw staffRes.error;
      setOrders((ordersRes.data || []) as OrderRow[]);
      setInventory(isAdmin ? ((invRes?.data || []) as InventoryRow[]) : []);
      const rawStaff = (staffRes?.data || []) as Array<StaffRow & { assigned_units?: string[] | null }>;
      setStaff(isAdmin ? (station === 'ALL' ? rawStaff : rawStaff.filter((s) => matchesStation(s.assigned_units, station))) : []);
      setCommissions((commRes?.data || []) as CommissionRow[]);
      if (commRes?.error) {
        console.warn('[DASHBOARD_COMMISSION_WARNING]', commRes.error.message);
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your dashboard summary right now. Please try again.", 'DASHBOARD_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, period, station, isAdmin, assignedUnits]);

  // Resolve the signed-in user's authoritative profile before enabling any period selection.
  // Only ADMIN / SUPER_ADMIN profiles may use historical dashboard periods.
  useEffect(() => {
    let active = true;
    const resolveDashboardAccess = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) return;
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role,is_super_admin,status,approval_status,disabled,assigned_units')
          .eq('id', user.id)
          .maybeSingle();
        if (profileError || !profile || !active) return;
        const fullAdmin = isFullAdmin({
          role: profile.role,
          isSuperAdmin: Boolean(profile.is_super_admin),
          status: profile.status,
          approvalStatus: profile.approval_status,
          disabled: Boolean(profile.disabled),
        });
        setIsAdmin(fullAdmin);
        setAssignedUnits(Array.isArray(profile.assigned_units) ? profile.assigned_units : []);
      } catch (accessError) {
        console.warn('[DASHBOARD_PERIOD_ACCESS]', accessError);
      } finally {
        if (active) setRoleResolved(true);
      }
    };
    void resolveDashboardAccess();
    return () => { active = false; };
  }, [supabase]);

  useEffect(() => {
    if (!hydrated || !roleResolved) return;
    if (!isAdmin && period !== 'TODAY') {
      setPeriod('TODAY');
      return;
    }
    loadDashboard();
  }, [loadDashboard, hydrated, roleResolved, isAdmin, period, setPeriod]);

  const dashboardRealtimeEnabled = hydrated && roleResolved && (isAdmin || period === 'TODAY');
  useRealtimeTable({ table: 'orders', enabled: dashboardRealtimeEnabled, onChange: loadDashboard, onRefetch: loadDashboard });
  useRealtimeTable({ table: 'inventory', enabled: dashboardRealtimeEnabled, onChange: loadDashboard, onRefetch: loadDashboard });
  useRealtimeTable({ table: 'carwash_commission_ledger', enabled: dashboardRealtimeEnabled, onChange: loadDashboard, onRefetch: loadDashboard });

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

    // Car Wash rows represent services, not stock-held products. Never include them in stock KPIs.
    const stockProducts = inventory.filter((i) =>
      (i.unit || '').trim().toUpperCase() !== 'CARWASH' &&
      i.archived !== true &&
      i.is_active !== false &&
      i.track_stock !== false
    );
    const lowStock = stockProducts.filter((i) => num(i.stock_level) <= num(i.min_stock));
    const stockRetailValue = stockProducts.reduce(
      (s, i) => s + Math.max(0, num(i.stock_level)) * Math.max(0, num(i.price)),
      0,
    );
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

    // Period-aware chart buckets use Africa/Nairobi wall-clock time.
    const trendBuckets: Array<{ key: string; label: string; sales: number; transactions: number }> = [];
    const trendIndex = new Map<string, number>();
    const addTrendBucket = (key: string, label: string) => {
      trendIndex.set(key, trendBuckets.length);
      trendBuckets.push({ key, label, sales: 0, transactions: 0 });
    };
    if (period === 'TODAY' || period === 'YESTERDAY') {
      for (let hour = 0; hour < 24; hour += 1) {
        const key = String(hour).padStart(2, '0');
        addTrendBucket(key, key + ':00');
      }
    } else if (period === 'THIS_WEEK') {
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((day, index) => addTrendBucket(String(index), day));
    } else if (period === 'THIS_MONTH') {
      const endWall = new Date((bounds.endMs ?? Date.now()) + 3 * 60 * 60 * 1000);
      const daysInMonth = new Date(Date.UTC(endWall.getUTCFullYear(), endWall.getUTCMonth() + 1, 0)).getUTCDate();
      for (let day = 1; day <= daysInMonth; day += 1) addTrendBucket(String(day), String(day));
    } else {
      const nowWall = new Date(Date.now() + 3 * 60 * 60 * 1000);
      for (let offset = 11; offset >= 0; offset -= 1) {
        const month = new Date(Date.UTC(nowWall.getUTCFullYear(), nowWall.getUTCMonth() - offset, 1));
        const key = String(month.getUTCFullYear()) + '-' + String(month.getUTCMonth() + 1).padStart(2, '0');
        addTrendBucket(key, month.toLocaleDateString('en-KE', { month: 'short', year: '2-digit', timeZone: 'UTC' }));
      }
    }
    for (const order of paid) {
      const ms = num(order.timestamp_ms) || (order.created_at ? Date.parse(order.created_at) : 0);
      if (!ms) continue;
      const wall = new Date(ms + 3 * 60 * 60 * 1000);
      let key = '';
      if (period === 'TODAY' || period === 'YESTERDAY') key = String(wall.getUTCHours()).padStart(2, '0');
      else if (period === 'THIS_WEEK') key = String((wall.getUTCDay() + 6) % 7);
      else if (period === 'THIS_MONTH') key = String(wall.getUTCDate());
      else key = String(wall.getUTCFullYear()) + '-' + String(wall.getUTCMonth() + 1).padStart(2, '0');
      const index = trendIndex.get(key);
      if (index !== undefined) {
        trendBuckets[index].sales += num(order.total);
        trendBuckets[index].transactions += 1;
      }
    }

    const departmentSales = Object.entries(unitSales)
      .map(([unit, value]) => ({
        name: unit === 'LOUNGE' ? 'Lounge' : unit === 'STORE' ? 'Store' : unit === 'CARWASH' ? 'Car Wash' : unit,
        value,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);

    const paymentTotals: Record<string, number> = {};
    for (const order of paid) {
      const method = String(order.payment_method || 'OTHER').trim().toUpperCase();
      const label = method === 'MPESA' || method === 'M-PESA' ? 'M-Pesa'
        : method === 'CASH' ? 'Cash'
          : method === 'CARD' ? 'Card' : 'Other';
      paymentTotals[label] = (paymentTotals[label] || 0) + num(order.total);
    }
    const paymentMix = Object.entries(paymentTotals)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const stockByArea: Record<string, { healthy: number; low: number; out: number }> = {};
    let outOfStockCount = 0;
    let healthyStockCount = 0;
    let lowStockCount = 0;
    for (const product of stockProducts) {
      const area = (product.unit || 'OTHER').trim().toUpperCase();
      if (!stockByArea[area]) stockByArea[area] = { healthy: 0, low: 0, out: 0 };
      const quantity = num(product.stock_level);
      if (quantity <= 0) {
        stockByArea[area].out += 1;
        outOfStockCount += 1;
      } else if (quantity <= num(product.min_stock)) {
        stockByArea[area].low += 1;
        lowStockCount += 1;
      } else {
        stockByArea[area].healthy += 1;
        healthyStockCount += 1;
      }
    }
    const stockHealth = Object.entries(stockByArea).map(([area, counts]) => ({
      area: area === 'LOUNGE' ? 'Lounge' : area === 'STORE' ? 'Store' : area,
      ...counts,
    }));
    const totalPaymentSales = paymentMix.reduce((sum, item) => sum + item.value, 0);



    return {
      totalSales,
      averageSale,
      yesterdaySales,
      byType,
      countByType,
      lowStock,
      stockProductsCount: stockProducts.length,
      stockRetailValue,
      postedCommission,
      paidCount: paid.length,
      topUnit,
      trendBuckets,
      departmentSales,
      paymentMix,
      totalPaymentSales,
      stockHealth,
      outOfStockCount,
      healthyStockCount,
      lowStockCount,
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
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 transition hover:bg-[#EA580C] disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      <PeriodStationBar
        period={isAdmin ? period : 'TODAY'}
        periodOptions={isAdmin ? PERIOD_OPTIONS : PERIOD_OPTIONS.filter((option) => option.value === 'TODAY')}
        station={station}
        showStation={isAdmin}
        onPeriodChange={isAdmin ? setPeriod : () => undefined}
        onStationChange={isAdmin ? setStation : undefined}
      />

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard} className="font-bold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      ) : (
        <>
          <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? 'xl:grid-cols-4 3xl:grid-cols-4' : 'xl:grid-cols-2'}`}>
            <DarkStatCard icon={Clock} label="Paid Sales" value={fmtKES(data.totalSales)} sub={`${filterSummary} · ${data.paidCount} paid`} accent />
            <DarkStatCard icon={ShoppingCart} label="Completed Orders" value={String(data.paidCount)} sub={filterSummary} />
            {isAdmin && <LightStatCard icon={Banknote} label="Average Sale" value={fmtKES(data.averageSale)} sub="Per paid transaction" />}
            {isAdmin && <LightStatCard icon={Package} label="Stock Retail Value" value={fmtKES(data.stockRetailValue)} sub={`${data.stockProductsCount} active products`} />}
          </div>

          {/* Management insights can reveal cross-period and cross-department business performance. */}
          {isAdmin && <div className="rounded-2xl border border-[#FFEDD5] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-[#FF6A00]" />
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-900">Daily Highlights</h2>
            </div>
            {insights.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-4 py-6 text-center text-sm text-zinc-500">
                Everything looks on track right now.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2 3xl:grid-cols-3 4xl:grid-cols-4">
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
          </div>}

          {isAdmin && <div className="grid gap-4 lg:grid-cols-3">
            <DepartmentCard icon={Coffee} label="Lounge" total={data.byType('LOUNGE')} salesCount={data.countByType('LOUNGE')} periodLabel={filterSummary} href="/pos/lounge" />
            <DepartmentCard icon={Car} label="Car Wash" total={data.byType('CARWASH')} salesCount={data.countByType('CARWASH')} periodLabel={filterSummary} href="/pos/carwash" />
            <DepartmentCard icon={Store} label="Retail Shop" total={data.byType('STORE')} salesCount={data.countByType('STORE')} periodLabel={filterSummary} href="/pos/store" />
          </div>}

          {isAdmin && <div className="grid gap-4 lg:grid-cols-3">
            <LightStatCard icon={Users} label="Team Members" value={String(staff.length)} sub={station === 'ALL' ? 'Active & pending staff accounts' : `Assigned to ${station}`} />
            <DarkStatCard icon={Banknote} label="Posted Attendant Commissions" value={fmtKES(data.postedCommission)} sub={`Car wash · ${filterSummary}`} />
            <LightStatCard icon={AlertTriangle} label="Low Stock Items" value={String(data.lowStock.length)} sub="At or below minimum level" accent={data.lowStock.length > 0} />
          </div>}

          <div className="grid gap-4 xl:grid-cols-3">
            <ChartPanel title="Sales Performance" subtitle={'Paid revenue trend · ' + filterSummary} icon={TrendingUp} className="xl:col-span-2" action={<span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">KES</span>}>
              {data.trendBuckets.some((point) => point.sales > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trendBuckets} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                    <defs><linearGradient id="dashboardSalesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF6A00" stopOpacity={0.24} /><stop offset="95%" stopColor="#FF6A00" stopOpacity={0.015} /></linearGradient></defs>
                    <CartesianGrid stroke="#F1F1F1" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#71717A', fontSize: 11 }} minTickGap={18} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: '#71717A', fontSize: 10 }} tickFormatter={(value) => value >= 1000 ? 'KSh ' + (value / 1000).toFixed(0) + 'k' : String(value)} width={62} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} formatter={(value) => [fmtKES(Number(value)), 'Paid sales']} />
                    <Area type="monotone" dataKey="sales" stroke="#FF6A00" strokeWidth={2.5} fill="url(#dashboardSalesFill)" activeDot={{ r: 5, strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <ChartEmptyState title="No paid sales in this period" detail="Sales activity will appear here as transactions are completed." />}
            </ChartPanel>

            <ChartPanel title="Revenue by Department" subtitle="Share of paid sales" icon={Activity}>
              {data.departmentSales.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.departmentSales} dataKey="value" nameKey="name" innerRadius="57%" outerRadius="82%" paddingAngle={3} stroke="white" strokeWidth={3}>
                      {data.departmentSales.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} formatter={(value) => fmtKES(Number(value))} />
                    <Legend verticalAlign="bottom" height={30} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <ChartEmptyState title="No department revenue yet" detail="Paid sales by Lounge, Store and Car Wash will be shown here." />}
            </ChartPanel>

            <ChartPanel title="Payment Method Mix" subtitle="Revenue collected by payment type" icon={CreditCard}>
              {data.paymentMix.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.paymentMix} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} stroke="white" strokeWidth={3}>
                      {data.paymentMix.map((entry, index) => <Cell key={entry.name} fill={PAYMENT_COLORS[entry.name] || CHART_COLORS[index % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} formatter={(value) => fmtKES(Number(value))} />
                    <Legend verticalAlign="bottom" height={30} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <ChartEmptyState title="Payment data will appear here" detail="Cash, M-Pesa and card collections are grouped after paid transactions." />}
            </ChartPanel>

            <ChartPanel title="Paid Transaction Activity" subtitle="Completed payment count by time interval" icon={ShoppingCart}>
              {data.trendBuckets.some((point) => point.transactions > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.trendBuckets} margin={{ top: 10, right: 12, left: 4, bottom: 0 }} barSize={22}>
                    <CartesianGrid stroke="#F1F1F1" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#71717A', fontSize: 11 }} minTickGap={18} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#71717A', fontSize: 10 }} width={34} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} formatter={(value) => [Number(value), 'Paid transactions']} />
                    <Bar dataKey="transactions" name="Paid transactions" fill="#27272A" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <ChartEmptyState title="No completed transactions yet" detail="Paid transaction activity will appear here as payments are completed." />}
            </ChartPanel>

            {isAdmin && <ChartPanel title="Inventory Health" subtitle="Tracked products by stock status" icon={Boxes} className="xl:col-span-2" action={<Link href="/inventory" className="text-xs font-bold text-[#C2410C] hover:text-[#9A3412]">Manage inventory <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>}>
              {data.stockHealth.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stockHealth} margin={{ top: 10, right: 12, left: 4, bottom: 0 }} barSize={34}>
                    <CartesianGrid stroke="#F1F1F1" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="area" tickLine={false} axisLine={false} tick={{ fill: '#52525B', fontSize: 12, fontWeight: 600 }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#71717A', fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #FED7AA', fontSize: 12 }} />
                    <Legend verticalAlign="bottom" height={30} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="healthy" name="Healthy stock" stackId="stock" fill="#16A34A" />
                    <Bar dataKey="low" name="Low stock" stackId="stock" fill="#F59E0B" />
                    <Bar dataKey="out" name="Out of stock" stackId="stock" fill="#DC2626" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <ChartEmptyState title="No tracked stock for this area" detail="Car Wash services are not counted as stock-held products." />}
            </ChartPanel>}
          </div>

          {isAdmin && <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#FF6A00]"><Activity className="h-5 w-5" /></div>
                <div><h2 className="text-sm font-bold text-zinc-900">Business Operations Monitor</h2><p className="mt-0.5 text-xs text-zinc-500">Live indicators · {filterSummary}</p></div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live data</span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MonitorMetric label="Healthy Stock" value={String(data.healthyStockCount)} detail="Products above minimum" icon={Boxes} tone="green" />
              <MonitorMetric label="Low Stock" value={String(data.lowStockCount)} detail="Products needing attention" icon={AlertTriangle} tone="amber" />
              <MonitorMetric label="Out of Stock" value={String(data.outOfStockCount)} detail="Products at zero or below" icon={Package} tone="red" />
              <MonitorMetric label="M-Pesa Collection" value={data.totalPaymentSales > 0 ? Math.round(((data.paymentMix.find((p) => p.name === 'M-Pesa')?.value || 0) / data.totalPaymentSales) * 100) + '%' : '—'} detail="Share of paid revenue" icon={CreditCard} tone="orange" />
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
              <p className="text-xs text-zinc-500">{data.lowStockCount + data.outOfStockCount} stock alerts across the selected inventory.</p>
              <Link href="/reports" className="inline-flex items-center gap-1 text-xs font-bold text-[#C2410C] hover:text-[#9A3412]">Explore business reports <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
          </section>}
        </>
      )}

    </div>
  );
}


const CHART_COLORS = ['#FF6A00', '#27272A', '#F59E0B', '#A1A1AA', '#16A34A'];
const PAYMENT_COLORS: Record<string, string> = { Cash: '#27272A', 'M-Pesa': '#16A34A', Card: '#FF6A00', Other: '#A1A1AA' };

function ChartPanel({
  title,
  subtitle,
  icon: Icon,
  action,
  className = '',
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={'min-w-0 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm ' + className}>
      <div className="flex min-h-10 items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#FF6A00]"><Icon className="h-4 w-4" /></div>
          <div className="min-w-0"><h2 className="text-sm font-bold text-zinc-900">{title}</h2><p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p></div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-4 h-[260px] min-w-0 w-full">{children}</div>
    </section>
  );
}

function ChartEmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-5 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-zinc-400 ring-1 ring-zinc-200"><Activity className="h-5 w-5" /></div>
      <p className="mt-3 text-sm font-semibold text-zinc-700">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500">{detail}</p>
    </div>
  );
}

function MonitorMetric({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  tone: 'green' | 'amber' | 'red' | 'orange';
}) {
  const tones = {
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    orange: 'bg-[#FFF7ED] text-[#C2410C]',
  };
  return (
    <div className="rounded-xl border border-zinc-100 bg-[#FAF9F7] p-4">
      <div className="flex items-center justify-between gap-2"><p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</p><span className={'flex h-8 w-8 items-center justify-center rounded-lg ' + tones[tone]}><Icon className="h-4 w-4" /></span></div>
      <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-zinc-900">{value}</p>
      <p className="mt-1 text-[11px] text-zinc-500">{detail}</p>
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
      <p className="mt-1 text-xs text-zinc-600">{periodLabel}: <span className="font-bold tabular-nums text-[#FF6A00]">{salesCount} paid sale{salesCount === 1 ? '' : 's'}</span></p>
    </Link>
  );
}
