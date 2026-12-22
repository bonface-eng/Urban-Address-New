'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCheck,
  CheckCircle2,
  ChefHat,
  Clock,
  Play,
  RefreshCcw,
  Search,
  UtensilsCrossed,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { num } from '@/lib/utils';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';
import { isBlockedProfile } from '@/lib/feature-access';

type OrderItem = {
  name?: string;
  quantity?: number;
  category?: string;
  notes?: string;
  department?: string;
};

type KitchenOrder = {
  id: string;
  type: string | null;
  status: string;
  prep_status: string | null;
  kitchen_status: string | null;
  table_number: string | null;
  cashier_name: string | null;
  customer_name: string | null;
  timestamp_ms: number | null;
  served_at: number | null;
  created_at: string | null;
  items: OrderItem[] | null;
};

type PrepFilter = 'ALL' | 'NEW' | 'PREPARING' | 'READY';

function isFoodItem(item: OrderItem): boolean {
  const cat = String(item.category || '').toLowerCase();
  return cat === 'food' || cat.includes('food') || cat.includes('meal') || cat.includes('grill') || cat.includes('snack');
}

function getOrderTime(o: KitchenOrder): number {
  const ms = num(o.timestamp_ms);
  if (ms > 0) return ms;
  return o.created_at ? new Date(o.created_at).getTime() : Date.now();
}

export default function KitchenBoardPage() {
  const supabase = getSupabaseBrowserClient();
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const [prepFilter, setPrepFilter] = useState<PrepFilter>('ALL');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAuthorized(false);
        return;
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, status, disabled, assigned_units, is_super_admin')
        .eq('id', user.id)
        .maybeSingle();

      const role = String(profile?.role || '').toUpperCase();
      const allowedRoles = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SUPERVISOR', 'KITCHEN', 'CASHIER']);
      if (
        !profile ||
        isBlockedProfile({ disabled: profile.disabled, status: profile.status }) ||
        (!profile.is_super_admin && !allowedRoles.has(role))
      ) {
        setAuthorized(false);
        setLoading(false);
        return;
      }
      setAuthorized(true);

      const { data, error: fetchErr } = await supabase
        .from('orders')
        .select('id, type, status, prep_status, kitchen_status, table_number, cashier_name, customer_name, timestamp_ms, served_at, created_at, items')
        .in('type', ['LOUNGE'])
        .not('status', 'in', '("VOIDED","REFUNDED","CANCELLED")')
        .order('timestamp_ms', { ascending: true })
        .limit(300);

      if (fetchErr) throw fetchErr;
      setOrders((data || []) as KitchenOrder[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load kitchen orders right now. Please try again.", 'KDS_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useRealtimeTable({ table: 'orders', filter: 'type=eq.LOUNGE', onChange: loadOrders, onRefetch: loadOrders });

  const kitchenOrders = useMemo(() => {
    return orders.filter((o) => {
      const hasKitchenFlag = Boolean(o.prep_status || o.kitchen_status);
      const items = Array.isArray(o.items) ? o.items : [];
      const hasFood = items.some(isFoodItem);
      return hasKitchenFlag || hasFood;
    });
  }, [orders]);

  const activeOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return kitchenOrders.filter((o) => {
      const status = (o.prep_status || o.kitchen_status || 'NEW').toUpperCase();
      if (status === 'SERVED') return false;
      if (prepFilter !== 'ALL' && status !== prepFilter) return false;
      if (term) {
        const itemsText = (Array.isArray(o.items) ? o.items : []).map((i) => i.name || '').join(' ');
        const hay = `${o.id} ${o.table_number || ''} ${o.cashier_name || ''} ${o.customer_name || ''} ${itemsText}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [kitchenOrders, prepFilter, search]);

  const completedOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return kitchenOrders
      .filter((o) => {
        const status = (o.prep_status || o.kitchen_status || '').toUpperCase();
        if (status !== 'SERVED') return false;
        if (term) {
          const hay = `${o.id} ${o.table_number || ''} ${o.cashier_name || ''} ${o.customer_name || ''}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      })
      .sort((a, b) => num(b.served_at || b.timestamp_ms) - num(a.served_at || a.timestamp_ms));
  }, [kitchenOrders, search]);

  const stats = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let served = 0;
    for (const o of kitchenOrders) {
      const st = (o.prep_status || o.kitchen_status || 'NEW').toUpperCase();
      if (st === 'PREPARING') preparing += 1;
      else if (st === 'READY') ready += 1;
      else if (st === 'SERVED') served += 1;
      else pending += 1;
    }
    return { pending, preparing, ready, served };
  }, [kitchenOrders]);

  async function updateStatus(orderId: string, nextStatus: 'PREPARING' | 'READY' | 'SERVED') {
    setUpdatingId(orderId);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        prep_status: nextStatus,
        kitchen_status: nextStatus,
        kitchen_updated_at: Date.now(),
        updated_at_ms: Date.now(),
      };
      if (nextStatus === 'SERVED') payload.served_at = Date.now();
      const { error: updErr } = await supabase.from('orders').update(payload).eq('id', orderId);
      if (updErr) throw updErr;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                prep_status: nextStatus,
                kitchen_status: nextStatus,
                served_at: nextStatus === 'SERVED' ? Date.now() : o.served_at,
              }
            : o
        )
      );
    } catch (err) {
      setError(friendlyError(err, "We couldn't update this order's status. Please try again.", 'KDS_UPDATE'));
    } finally {
      setUpdatingId(null);
    }
  }

  function waitLabel(o: KitchenOrder): string {
    const mins = Math.max(0, Math.floor((now - getOrderTime(o)) / 60_000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }

  if (!authorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Kitchen Board"
          description="Restricted to authorised kitchen, lounge cashier, supervisor, and management staff."
          icon={ChefHat}
          dark
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Your account does not currently have permission to access the Kitchen Display Board. Contact an administrator if you require KDS access.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations · KDS-01"
        title="Kitchen Board"
        description="Track incoming lounge kitchen orders, preparation progress, wait times, and completed tickets."
        icon={ChefHat}
        dark
        actions={
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-primary/90 disabled:opacity-60"
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard icon={Clock} label="Pending / New" value={String(stats.pending)} sub="Waiting to start prep" accent />
        <LightStatCard icon={UtensilsCrossed} label="Preparing" value={String(stats.preparing)} sub="In progress in kitchen" />
        <DarkStatCard icon={CheckCircle2} label="Ready" value={String(stats.ready)} sub="Ready for waitstaff pickup" />
        <LightStatCard icon={CheckCheck} label="Served" value={String(stats.served)} sub="Completed orders" />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition ${
              tab === 'active' ? 'bg-primary text-white shadow-sm shadow-primary/30' : 'bg-accent/20 text-primary hover:bg-accent/40'
            }`}
          >
            Active Tickets ({activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition ${
              tab === 'completed' ? 'bg-primary text-white shadow-sm shadow-primary/30' : 'bg-accent/20 text-primary hover:bg-accent/40'
            }`}
          >
            Completed ({completedOrders.length})
          </button>
          {tab === 'active' &&
            (['ALL', 'NEW', 'PREPARING', 'READY'] as PrepFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPrepFilter(f)}
                className={`min-h-[40px] rounded-full px-3.5 text-[11px] font-bold uppercase tracking-wider transition ${
                  prepFilter === f ? 'bg-primary text-white' : 'border border-border bg-card text-muted-foreground hover:border-border'
                }`}
              >
                {f}
              </button>
            ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, table, item..."
            className="h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/50/20"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4 4xl:grid-cols-5 5xl:grid-cols-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : tab === 'active' ? (
        activeOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-3 text-sm font-bold text-muted-foreground">{MESSAGES.emptyKitchen}</p>
            <p className="mt-1 text-xs text-muted-foreground">New lounge food orders sent to the kitchen will appear here.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4 4xl:grid-cols-5 5xl:grid-cols-6">
            {activeOrders.map((order) => {
              const status = (order.prep_status || order.kitchen_status || 'NEW').toUpperCase();
              const items = Array.isArray(order.items) ? order.items : [];
              const displayItems = items.some(isFoodItem) ? items.filter(isFoodItem) : items;
              const isPreparing = status === 'PREPARING';
              const isReady = status === 'READY';
              return (
                <article
                  key={order.id}
                  className={`flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition ${
                    isReady
                      ? 'border-emerald-400 ring-1 ring-emerald-200'
                      : isPreparing
                        ? 'border-[#FF6A00] ring-1 ring-orange-200'
                        : 'border-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg border border-accent/40 bg-accent/20 px-2.5 py-1 font-mono text-xs font-bold text-primary">
                          {order.table_number ? `Table ${order.table_number}` : `#${order.id.slice(0, 6).toUpperCase()}`}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            isReady
                              ? 'bg-emerald-100 text-emerald-800'
                              : isPreparing
                                ? 'bg-orange-100 text-primary'
                                : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Order #{order.id.slice(0, 8).toUpperCase()} · {new Date(getOrderTime(order)).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {order.cashier_name && (
                        <p className="text-[11px] text-muted-foreground">Staff: {order.cashier_name}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 font-mono text-xs font-bold text-foreground">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {waitLabel(order)}
                      </p>
                      <p className={`mt-1 text-[10px] font-bold uppercase ${order.status === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {order.status}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex-1 space-y-2 border-y border-border py-3">
                    {displayItems.map((it, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <span className="font-bold text-primary">{num(it.quantity, 1)}×</span>{' '}
                          <span className="font-medium text-foreground">{it.name || 'Item'}</span>
                          {it.notes && <p className="text-xs italic text-red-600">Note: {it.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex gap-2">
                    {!isPreparing && !isReady && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => updateStatus(order.id, 'PREPARING')}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90 disabled:opacity-50"
                      >
                        <Play className="h-3.5 w-3.5" /> Start Prep
                      </button>
                    )}
                    {isPreparing && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => updateStatus(order.id, 'READY')}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Ready
                      </button>
                    )}
                    {isReady && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => updateStatus(order.id, 'SERVED')}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90 disabled:opacity-50"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark Served
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Table</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Staff</th>
                  <th className="px-5 py-3">Served At</th>
                </tr>
              </thead>
              <tbody>
                {completedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                      No completed kitchen orders found.
                    </td>
                  </tr>
                ) : (
                  completedOrders.map((o) => (
                    <tr key={o.id} className="border-b border-border last:border-0">
                      <td className="px-5 py-3 font-mono text-xs text-muted-foreground">#{o.id.slice(0, 8).toUpperCase()}</td>
                      <td className="px-5 py-3 font-medium text-foreground">{o.table_number || '—'}</td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {(Array.isArray(o.items) ? o.items : []).map((i) => `${num(i.quantity, 1)}× ${i.name}`).join(', ') || '—'}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">{o.cashier_name || '—'}</td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {o.served_at ? new Date(num(o.served_at)).toLocaleString('en-KE') : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
