'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { Banknote, ShoppingCart, Package, Users, AlertTriangle, Clock, Car, Coffee, Store } from 'lucide-react';

type OrderRow = { id: string; type: string; status: string; total: number | null; timestamp_ms: number | null; created_at: string | null; payment_method: string | null; customer_name: string | null; cashier_name: string | null; department: string | null };

export default function DashboardPage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [ordersRes, invRes, staffRes, commRes] = await Promise.all([
          supabase.from('orders').select('id,type,status,total,timestamp_ms,created_at,payment_method,customer_name,cashier_name,department').order('timestamp_ms', { ascending: false }).limit(1000),
          supabase.from('inventory').select('id,name,stock_level,min_stock,unit,archived,track_stock,price,cost_price').eq('archived', false),
          supabase.from('profiles').select('id,display_name,role,status,account_type,email').neq('account_type', 'CLIENT'),
          supabase.from('carwash_commission_ledger').select('commission_amount,status,entry_type,attendant_name,created_at').limit(2000),
        ]);
        if (ordersRes.error) throw ordersRes.error;
        if (invRes.error) throw invRes.error;
        if (staffRes.error) throw staffRes.error;
        // commissions may be restricted; don't hard fail
        if (!mounted) return;
        setOrders((ordersRes.data || []) as any);
        setInventory(invRes.data || []);
        setStaff(staffRes.data || []);
        setCommissions(commRes.data || []);
        if (commRes.error) console.warn('commission load warning', commRes.error.message);
      } catch (e: any) {
        if (!mounted) return;
        setError(e?.message || 'Failed to load dashboard data.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, [supabase]);

  const stats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const paid = orders.filter(o => o.status === 'PAID');
    const totalSales = paid.reduce((s, o) => s + num(o.total), 0);
    const todaySales = paid.filter(o => num(o.timestamp_ms) >= startOfToday).reduce((s, o) => s + num(o.total), 0);
    const monthSales = paid.filter(o => num(o.timestamp_ms) >= startOfMonth).reduce((s, o) => s + num(o.total), 0);
    const byType = (type: string) => paid.filter(o => o.type === type).reduce((s, o) => s + num(o.total), 0);
    const todayByType = (type: string) => paid.filter(o => o.type === type && num(o.timestamp_ms) >= startOfToday).reduce((s, o) => s + num(o.total), 0);
    const lowStock = inventory.filter(i => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock));
    const stockRetailValue = inventory.reduce((s, i) => s + num(i.stock_level) * num(i.price), 0);
    const pendingCommission = commissions.filter(c => c.status === 'POSTED').reduce((s, c) => s + num(c.commission_amount), 0);
    const recent = orders.slice(0, 8);
    return { totalSales, todaySales, monthSales, byType, todayByType, lowStock, stockRetailValue, pendingCommission, recent, paidCount: paid.length };
  }, [orders, inventory, commissions]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Overview</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">Live business performance from Supabase records.</p>
      </div>

      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-200 bg-white" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Banknote} label="Total Sales (Paid)" value={fmtKES(stats.totalSales)} sub={`${stats.paidCount} paid transactions`} />
            <StatCard icon={Clock} label="Today's Sales" value={fmtKES(stats.todaySales)} sub="Since midnight" accent />
            <StatCard icon={ShoppingCart} label="This Month" value={fmtKES(stats.monthSales)} sub="Calendar month to date" />
            <StatCard icon={Package} label="Inventory (Retail Value)" value={fmtKES(stats.stockRetailValue)} sub={`${inventory.length} active products`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Coffee className="h-4 w-4 text-primary" /> Lounge</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{fmtKES(stats.byType('LOUNGE'))}</p>
                <p className="mt-1 text-xs text-zinc-500">Today: {fmtKES(stats.todayByType('LOUNGE'))}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Car className="h-4 w-4 text-primary" /> Car Wash</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{fmtKES(stats.byType('CARWASH'))}</p>
                <p className="mt-1 text-xs text-zinc-500">Today: {fmtKES(stats.todayByType('CARWASH'))}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Store className="h-4 w-4 text-primary" /> Retail Shop</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{fmtKES(stats.byType('STORE'))}</p>
                <p className="mt-1 text-xs text-zinc-500">Today: {fmtKES(stats.todayByType('STORE'))}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-zinc-500" /> Staff</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{staff.length}</p>
                <p className="mt-1 text-xs text-zinc-500">Staff accounts (excluding clients)</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Banknote className="h-4 w-4 text-zinc-500" /> Commission Ledger (Net Posted)</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{fmtKES(stats.pendingCommission)}</p>
                <p className="mt-1 text-xs text-zinc-500">From carwash_commission_ledger (POSTED)</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Low Stock Alerts</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-zinc-900">{stats.lowStock.length}</p>
                <p className="mt-1 text-xs text-zinc-500">Products at or below minimum stock</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Recent Transactions</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-y border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-3 font-semibold">Time</th><th className="px-5 py-3 font-semibold">Type</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Cashier</th><th className="px-5 py-3 font-semibold text-right">Total</th>
                    </tr></thead>
                    <tbody>
                      {stats.recent.map((o) => (
                        <tr key={o.id} className="border-b border-zinc-100 last:border-0">
                          <td className="px-5 py-3 text-zinc-600">{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                          <td className="px-5 py-3"><span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">{o.type}</span></td>
                          <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                          <td className="px-5 py-3 text-zinc-600">{o.cashier_name || '—'}</td>
                          <td className="px-5 py-3 text-right font-medium text-zinc-900">{fmtKES(num(o.total))}</td>
                        </tr>
                      ))}
                      {stats.recent.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-sm text-zinc-500">No transactions found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Low Stock Items</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-y border-zinc-100 bg-zinc-50/70 text-left text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Unit</th><th className="px-5 py-3 font-semibold text-right">Stock</th><th className="px-5 py-3 font-semibold text-right">Min</th>
                    </tr></thead>
                    <tbody>
                      {stats.lowStock.slice(0, 8).map((p: any) => (
                        <tr key={p.id} className="border-b border-zinc-100 last:border-0">
                          <td className="px-5 py-3 text-zinc-800">{p.name}</td>
                          <td className="px-5 py-3 text-zinc-500">{p.unit}</td>
                          <td className="px-5 py-3 text-right font-medium text-amber-700">{num(p.stock_level)}</td>
                          <td className="px-5 py-3 text-right text-zinc-500">{num(p.min_stock)}</td>
                        </tr>
                      ))}
                      {stats.lowStock.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-sm text-zinc-500">No low-stock items.</td></tr>}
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
            <p className={cnLike("mt-2 text-2xl font-bold tracking-tight", accent ? "text-primary" : "text-zinc-900")}>{value}</p>
            <p className="mt-1 text-xs text-zinc-500">{sub}</p>
          </div>
          <div className={cnLike("flex h-10 w-10 items-center justify-center rounded-lg", accent ? "bg-primary/10 text-primary" : "bg-zinc-100 text-zinc-600")}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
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

function cnLike(...parts: Array<string | false | undefined>) { return parts.filter(Boolean).join(' '); }
