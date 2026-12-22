'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, Receipt, RefreshCcw, TrendingUp, Wallet } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { formatActiveFilterSummary, getPeriodBounds } from '@/lib/period-filters';
import { usePeriodStationParams } from '@/lib/use-period-station-params';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type OrderRow = {
  id: string;
  type: string | null;
  status: string;
  total: number | null;
  payment_method: string | null;
  timestamp_ms: number | null;
  created_at: string | null;
};

type PettyCashRow = {
  id: string;
  amount: number | null;
  reason: string | null;
  status: string | null;
  requester_name: string | null;
  timestamp_ms: number | null;
  created_at: string | null;
};

export default function FinancePage() {
  const supabase = getSupabaseBrowserClient();
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'TODAY',
    defaultStation: 'ALL',
  });
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [pettyCash, setPettyCash] = useState<PettyCashRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filterSummary = useMemo(() => formatActiveFilterSummary(period, station), [period, station]);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bounds = getPeriodBounds(period);
      let ordersQuery = supabase
        .from('orders')
        .select('id,type,status,total,payment_method,timestamp_ms,created_at')
        .order('timestamp_ms', { ascending: false })
        .limit(2000);
      if (bounds.startMs !== null) ordersQuery = ordersQuery.gte('timestamp_ms', bounds.startMs);
      if (bounds.endMs !== null) ordersQuery = ordersQuery.lte('timestamp_ms', bounds.endMs);
      if (station !== 'ALL') ordersQuery = ordersQuery.eq('type', station);

      let pettyQuery = supabase
        .from('petty_cash')
        .select('id,amount,reason,status,requester_name,timestamp_ms,created_at')
        .order('created_at', { ascending: false })
        .limit(500);
      if (bounds.startIso) pettyQuery = pettyQuery.gte('created_at', bounds.startIso);
      if (bounds.endIso) pettyQuery = pettyQuery.lte('created_at', bounds.endIso);

      const [oRes, pRes] = await Promise.all([ordersQuery, pettyQuery]);
      if (oRes.error) throw oRes.error;
      setOrders((oRes.data || []) as OrderRow[]);
      setPettyCash((pRes.data || []) as PettyCashRow[]);
      if (pRes.error) {
        console.warn('[FINANCE_PETTY_CASH_WARNING]', pRes.error.message);
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load the financial summary right now. Please try again.", 'FINANCE_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase, period, station]);

  useEffect(() => {
    if (!hydrated) return;
    loadFinance();
  }, [loadFinance, hydrated]);

  useRealtimeTable({ table: 'orders', enabled: hydrated, onChange: loadFinance, onRefetch: loadFinance });
  useRealtimeTable({ table: 'petty_cash', enabled: hydrated, onChange: loadFinance, onRefetch: loadFinance });

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status === 'PAID');
    const revenue = paid.reduce((s, o) => s + num(o.total), 0);
    const byMethod: Record<string, number> = {};
    for (const o of paid) {
      const k = o.payment_method || 'OTHER';
      byMethod[k] = (byMethod[k] || 0) + num(o.total);
    }
    const byType: Record<string, number> = {};
    for (const o of paid) {
      const k = o.type || 'OTHER';
      byType[k] = (byType[k] || 0) + num(o.total);
    }
    const approvedExpenses = pettyCash
      .filter((e) => !e.status || e.status.toUpperCase() === 'APPROVED' || e.status.toUpperCase() === 'PAID')
      .reduce((s, e) => s + num(e.amount), 0);
    return {
      revenue,
      byMethod,
      byType,
      totalExpenses: approvedExpenses,
      net: revenue - approvedExpenses,
      paidCount: paid.length,
    };
  }, [orders, pettyCash]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Sales & Finance · ${filterSummary}`}
        title="Finance"
        description={`Paid revenue by payment method and petty cash spending for ${filterSummary} (Africa/Nairobi time).`}
        icon={Receipt}
        dark
        actions={
          <button
            type="button"
            onClick={loadFinance}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90 disabled:opacity-60"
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
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={loadFinance} className="font-bold underline">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-card" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DarkStatCard icon={Banknote} label="Total Paid Revenue" value={fmtKES(stats.revenue)} sub={`${stats.paidCount} paid sales`} accent />
            <LightStatCard icon={Wallet} label="Petty Cash Spend" value={fmtKES(stats.totalExpenses)} sub={`${pettyCash.length} record(s)`} />
            <DarkStatCard icon={TrendingUp} label="Net Position" value={fmtKES(stats.net)} sub="Revenue minus petty cash" />
            <LightStatCard
              icon={Receipt}
              label="Top Department"
              value={fmtKES(Math.max(stats.byType.LOUNGE || 0, stats.byType.CARWASH || 0, stats.byType.STORE || 0))}
              sub={`Lounge ${fmtKES(stats.byType.LOUNGE || 0)} · Wash ${fmtKES(stats.byType.CARWASH || 0)}`}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-bold text-foreground">Revenue by Payment Method</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(stats.byMethod)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => (
                      <tr key={k} className="border-b border-border last:border-0 hover:bg-secondary/50">
                        <td className="px-5 py-3 font-medium text-foreground">{k}</td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-foreground">{fmtKES(v)}</td>
                      </tr>
                    ))}
                  {Object.keys(stats.byMethod).length === 0 && (
                    <tr><td colSpan={2} className="px-5 py-10 text-center text-muted-foreground">{MESSAGES.emptyGeneric}</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="border-b border-border px-5 py-4">
                <h2 className="text-sm font-bold text-foreground">Recent Petty Cash</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Description</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {pettyCash.slice(0, 12).map((e) => (
                    <tr key={e.id} className="border-b border-border last:border-0 hover:bg-secondary/50">
                      <td className="px-5 py-3 whitespace-nowrap text-muted-foreground">{fmtDate(num(e.timestamp_ms) || e.created_at)}</td>
                      <td className="px-5 py-3 text-foreground">
                        <p className="font-medium">{e.reason || 'Petty cash item'}</p>
                        {e.requester_name && <p className="text-[11px] text-muted-foreground">By {e.requester_name}</p>}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                          {e.status || 'RECORDED'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-foreground">{fmtKES(num(e.amount))}</td>
                    </tr>
                  ))}
                  {pettyCash.length === 0 && (
                    <tr><td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">{MESSAGES.emptyExpenses}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
