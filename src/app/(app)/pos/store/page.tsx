'use client';

import { DailyXReportButton } from '@/components/pos/daily-x-report-button';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { History, PauseCircle, Printer, Search, ShoppingBag, X, Banknote, Smartphone, CreditCard } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { cartTotal, makeId, type CartLine } from '@/lib/pos';
import { generateReceiptNumber } from '@/lib/business-config';
import type { ReceiptData } from '@/lib/receipt-utils';
import { loadReceiptHistory, markReceiptReprinted, saveReceiptToHistory } from '@/lib/receipt-history';
import { buildReceiptFromOrder } from '@/lib/receipt-builder';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { getPeriodBounds, matchesPeriod, type PeriodFilter } from '@/lib/period-filters';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import {
  evaluateClearHeldBill,
  mergeHeldBillEvent,
  reconcileReceiptHistoryWithServerIds,
} from '@/lib/held-bills';
import { isAccountActive } from '@/lib/permissions';
import { useLivePermissions } from '@/components/permissions/live-permissions-provider';
import { CheckoutCart } from '@/components/pos/checkout-cart';
import {
  ClearHeldBillButton,
  ClearHeldBillDialog,
  useDelayedClearHeldBill,
} from '@/components/pos/clear-held-bill-control';
import { LiveHeldBillsRail, type LiveHeldBillItem } from '@/components/pos/live-held-bills-rail';
import { PosCartDrawer } from '@/components/pos/pos-cart-drawer';
import { ReceiptDialog } from '@/components/pos/receipt-dialog';
import { ReceiptPreview } from '@/components/pos/receipt-preview';
import { PageHeader } from '@/components/ui/page-header';

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock_level: number;
  unit: string;
  department: string | null;
  track_stock: boolean;
  barcode: string | null;
};

type HeldItem = {
  productId?: string;
  id?: string;
  name?: string;
  price?: number;
  quantity?: number;
  category?: string;
  department?: string | null;
};

type HeldBill = {
  id: string;
  type?: string | null;
  status?: string | null;
  payment_status?: string | null;
  cashier_id?: string | null;
  total: number | null;
  timestamp_ms: number | null;
  created_at: string | null;
  items: HeldItem[] | null;
  discount: number | null;
  customer_name: string | null;
  payment_method: string | null;
};

export default function StorePOS() {
  const supabase = getSupabaseBrowserClient();
  const livePerms = useLivePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [q, setQ] = useState('');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [holdBusy, setHoldBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);
  const [receiptHistory, setReceiptHistory] = useState<ReceiptData[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [historyPeriod, setHistoryPeriod] = useState<PeriodFilter>('ALL_TIME');
  const [userId, setUserId] = useState<string | null>(null);
  const [cashierName, setCashierName] = useState<string>('Staff');
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [heldLoading, setHeldLoading] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<{ id: string; label: string; total: number } | null>(null);
  const checkoutLockRef = useRef(false);
  const holdLockRef = useRef(false);
  const removedHeldRef = useRef<Map<string, HeldBill>>(new Map());

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (profile?.display_name) setCashierName(String(profile.display_name));
      }
      const { data, error } = await supabase
        .from('inventory')
        .select('id,name,category,price,stock_level,unit,department,track_stock,barcode')
        .eq('archived', false)
        .eq('unit', 'STORE')
        .order('name');
      if (error) throw error;
      setProducts((data || []) as Product[]);
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't load retail items right now. Please try again.", 'STORE_POS_LOAD') });
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  const fetchHeldBills = useCallback(async (openModal = false) => {
    setHeldLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('id,type,status,payment_status,cashier_id,total,timestamp_ms,created_at,items,discount,customer_name,payment_method')
        .eq('status', 'PENDING')
        .eq('type', 'STORE')
        .order('timestamp_ms', { ascending: false })
        .limit(50);
      if (error) {
        if (openModal) setMsg({ type: 'err', text: friendlyError(error, "We couldn't load saved bills right now.", 'STORE_LOAD_HELD') });
        return;
      }
      setHeldBills((data || []) as HeldBill[]);
      if (openModal) setShowHeld(true);
    } finally {
      setHeldLoading(false);
    }
  }, [supabase]);

  const reconcileHistory = useCallback(async () => {
    const local = loadReceiptHistory('STORE');
    if (local.length === 0) return;
    const ids = local.map((r) => String(r.id || '')).filter(Boolean);
    if (ids.length === 0) return;
    const { data, error } = await supabase.from('orders').select('id').in('id', ids);
    if (error || !data) return;
    const alive = new Set((data as Array<{ id: string }>).map((r) => String(r.id)));
    const reconciled = reconcileReceiptHistoryWithServerIds(local, alive);
    if (reconciled.length !== local.length) setReceiptHistory(reconciled);
  }, [supabase]);

  useEffect(() => {
    setReceiptHistory(loadReceiptHistory('STORE'));
    void loadProducts();
    void fetchHeldBills(false);
    void reconcileHistory();
  }, [loadProducts, fetchHeldBills, reconcileHistory]);

  useRealtimeTable({ table: 'inventory', filter: 'unit=eq.STORE', onChange: loadProducts, onRefetch: loadProducts });
  useRealtimeTable<HeldBill>({
    table: 'orders',
    filter: 'type=eq.STORE',
    onChange: (payload) => {
      setHeldBills((prev) => mergeHeldBillEvent(prev, payload, 'STORE'));
    },
    onRefetch: () => void fetchHeldBills(false),
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => !term || `${p.name} ${p.category} ${p.barcode || ''}`.toLowerCase().includes(term));
  }, [products, q]);

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;
  const cartCount = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  function addProduct(p: Product) {
    setCart((prev) => {
      const found = prev.find((l) => l.productId === p.id);
      const nextQty = (found?.quantity || 0) + 1;
      if (p.track_stock !== false && nextQty > num(p.stock_level)) {
        setMsg({ type: 'err', text: `Only ${num(p.stock_level)} of ${p.name} available in stock.` });
        return prev;
      }
      if (found) return prev.map((l) => (l.productId === p.id ? { ...l, quantity: nextQty } : l));
      return [...prev, { productId: p.id, name: p.name, price: num(p.price), quantity: 1, category: p.category, department: p.department, trackStock: p.track_stock !== false, stockLevel: num(p.stock_level) }];
    });
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) => prev.map((l) => (l.productId === id ? { ...l, quantity: l.quantity + delta } : l)).filter((l) => l.quantity > 0));
  }
  function removeLine(id: string) { setCart((prev) => prev.filter((l) => l.productId !== id)); }
  function undoRemove(line: CartLine, index: number) {
    setCart((prev) => {
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, line);
      return next;
    });
  }
  function clear() {
    setCart([]);
    setDiscount(0);
    setCashTendered(0);
    setPaymentRef('');
    setEditingOrderId(null);
    setMsg(null);
  }

  function buildItems(status: 'DRAFT' | 'COMMITTED') {
    return cart.map((l) => ({
      productId: l.productId,
      name: l.name,
      price: l.price,
      quantity: l.quantity,
      category: l.category,
      department: l.department || 'STORE',
      status,
    }));
  }

  async function loadHeld() {
    await fetchHeldBills(true);
  }

  const { pendingUndo, busyId: clearBusyId, scheduleClear, undoPending } = useDelayedClearHeldBill({
    onCommit: async (orderId) => {
      try {
        const res = await fetch('/api/pos/held-bills/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, reason: 'Cleared from Retail Shop POS' }),
        });
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !body.ok) {
          return { ok: false, error: body.error || MESSAGES.heldBillClearFailed };
        }
        removedHeldRef.current.delete(orderId);
        if (editingOrderId === orderId) setEditingOrderId(null);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyError(err, MESSAGES.heldBillClearFailed, 'STORE_CLEAR_HELD') };
      }
    },
    onOptimisticRemove: (orderId) => {
      setHeldBills((prev) => {
        const target = prev.find((b) => b.id === orderId);
        if (target) removedHeldRef.current.set(orderId, target);
        return prev.filter((b) => b.id !== orderId);
      });
    },
    onRestore: (orderId) => {
      const saved = removedHeldRef.current.get(orderId);
      removedHeldRef.current.delete(orderId);
      if (saved) {
        setHeldBills((prev) => (prev.some((b) => b.id === orderId) ? prev : [saved, ...prev]));
      } else {
        void fetchHeldBills(false);
      }
    },
    onSuccess: (text) => setMsg({ type: 'ok', text }),
    onError: (text) => setMsg({ type: 'err', text }),
  });

  function recallBill(order: HeldBill) {
    const items = Array.isArray(order.items) ? order.items : [];
    setCart(
      items.map((it) => ({
        productId: String(it.productId || it.id || makeId()),
        name: String(it.name || 'Item'),
        price: num(it.price),
        quantity: Math.max(1, num(it.quantity, 1)),
        category: String(it.category || 'General'),
        department: it.department || 'STORE',
        trackStock: true,
      }))
    );
    setDiscount(num(order.discount));
    setPaymentMethod(order.payment_method || 'CASH');
    setEditingOrderId(order.id);
    setShowHeld(false);
    setMsg({ type: 'ok', text: `Saved bill ${order.id.slice(0, 8).toUpperCase()} is ready. Checkout will complete this same bill.` });
  }

  async function holdBill() {
    if (cart.length === 0 || busy || holdBusy || holdLockRef.current) return;
    holdLockRef.current = true;
    setHoldBusy(true);
    setMsg(null);
    const wasEditing = Boolean(editingOrderId);
    try {
      const now = Date.now();
      const payload = {
        type: 'STORE',
        department: 'STORE',
        status: 'PENDING',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        updated_at_ms: now,
        items: buildItems('DRAFT'),
      };
      let savedId = editingOrderId;
      if (editingOrderId) {
        const { data: updated, error } = await supabase
          .from('orders')
          .update(payload)
          .eq('id', editingOrderId)
          .eq('status', 'PENDING')
          .select('id');
        if (error) throw error;
        if (!updated || updated.length === 0) {
          throw new Error('This bill could not be updated because it is no longer open.');
        }
      } else {
        savedId = makeId();
        const { error } = await supabase.from('orders').insert({ id: savedId, ...payload, created_at: new Date(now).toISOString() });
        if (error) throw error;
      }
      try {
        const provisional = buildReceiptFromOrder({ id: String(savedId), ...payload });
        setReceipt(provisional);
        setReceiptDialogOpen(true);
      } catch (rErr) {
        console.warn('[STORE_PROVISIONAL_RECEIPT]', rErr);
      }
      clear();
      setMsg({ type: 'ok', text: wasEditing ? MESSAGES.billUpdated : MESSAGES.billHeld });
      void fetchHeldBills(false);
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't save this bill. Please try again.", 'STORE_HOLD') });
    } finally {
      holdLockRef.current = false;
      setHoldBusy(false);
    }
  }

  async function completeSale() {
    if (cart.length === 0 || busy || holdBusy || checkoutLockRef.current) return;
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) {
      setMsg({ type: 'err', text: 'Cash received is less than the total due.' });
      return;
    }
    if (paymentMethod === 'MPESA' && !paymentRef.trim()) {
      setMsg({ type: 'err', text: 'Please enter the M-Pesa confirmation code.' });
      return;
    }

    checkoutLockRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      for (const line of cart) {
        if (line.trackStock === false) continue;
        const { data: inv, error: invErr } = await supabase
          .from('inventory')
          .select('stock_level,track_stock')
          .eq('id', line.productId)
          .maybeSingle();
        if (invErr) throw invErr;
        if (inv && inv.track_stock !== false && num(inv.stock_level) < num(line.quantity)) {
          setMsg({ type: 'err', text: `Only ${num(inv.stock_level)} of ${line.name} left in stock.` });
          return;
        }
      }

      const now = Date.now();
      const orderPayload = {
        type: 'STORE',
        department: 'STORE',
        status: 'PAID',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        payment_ref: paymentRef.trim() || null,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        paid_at: now,
        updated_at_ms: now,
        cash_tendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
        change_due: paymentMethod === 'CASH' ? changeDue : null,
        payment_status: 'PAID',
        items: buildItems('COMMITTED'),
      };

      let orderId = editingOrderId;
      if (editingOrderId) {
        const { error } = await supabase.from('orders').update(orderPayload).eq('id', editingOrderId).eq('status', 'PENDING');
        if (error) throw error;
      } else {
        orderId = makeId();
        const { error } = await supabase.from('orders').insert({ id: orderId, ...orderPayload, created_at: new Date(now).toISOString() });
        if (error) throw error;
      }

      for (const line of cart) {
        if (line.trackStock === false) continue;
        const { data: inv } = await supabase.from('inventory').select('stock_level,track_stock').eq('id', line.productId).maybeSingle();
        if (inv && inv.track_stock !== false) {
          await supabase.from('inventory').update({ stock_level: num(inv.stock_level) - num(line.quantity), updated_at_ms: Date.now() }).eq('id', line.productId);
        }
      }

      try {
        const receiptNumber = generateReceiptNumber('STORE', orderId);
        const nextReceipt: ReceiptData = {
          id: String(orderId),
          receiptNumber,
          type: 'STORE',
          status: 'PAID',
          items: cart.map((l) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category })),
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          paymentMethod,
          paymentRef: paymentRef.trim() || null,
          cashTendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
          changeDue: paymentMethod === 'CASH' ? changeDue : null,
          balanceDue: 0,
          cashierName,
          timestamp: now,
          isReprint: false,
        };
        setReceipt(nextReceipt);
        setReceiptHistory(saveReceiptToHistory('STORE', nextReceipt));
        setReceiptDialogOpen(true);
        setMsg({ type: 'ok', text: `${MESSAGES.saleCompleted} Receipt ${receiptNumber}.` });
      } catch (rErr) {
        console.warn('[STORE_RECEIPT_ERROR]', rErr);
        setMsg({ type: 'ok', text: "Sale completed. We couldn't show the receipt right now. You can open it from Sales history." });
      }
      clear();
      loadProducts();
    } catch (err) {
      setMsg({ type: 'err', text: friendlyError(err, "We couldn't complete this sale. Please try again.", 'STORE_CHECKOUT') });
    } finally {
      checkoutLockRef.current = false;
      setBusy(false);
    }
  }

  function handleReprint(entry: ReceiptData) {
    const id = entry.receiptNumber || entry.id;
    setReceiptHistory(markReceiptReprinted('STORE', id));
      setReceipt({ ...entry, isReprint: true });
      setReceiptDialogOpen(true);
      setShowHistory(false);
    setMsg({ type: 'ok', text: MESSAGES.receiptReprint });
  }

  const cartPanel = (
    <div className="space-y-4">
      <CheckoutCart
        items={cart}
        total={totals.total}
        subtotal={totals.subtotal}
        discount={totals.discount}
        onQtyChange={updateQty}
        onRemove={removeLine}
        onUndoRemove={undoRemove}
        onClear={clear}
        onHold={holdBill}
        onCheckout={completeSale}
        holdLabel={editingOrderId ? 'Update Hold' : 'Hold'}
        checkoutLabel="Complete Sale"
        holdLoading={holdBusy}
        checkoutLoading={busy}
        checkoutDisabled={cart.length === 0}
        checkoutDisabledReason={cart.length === 0 ? 'Add items to the cart to continue.' : undefined}
        ariaLabel="Retail shop checkout cart"
      >
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-zinc-700">
            Discount (KES)
            <input type="number" min={0} value={discount} onChange={(e) => setDiscount(num(e.target.value))} className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]" />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Payment Method
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]">
              <option value="CASH">Cash</option>
              <option value="MPESA">M-Pesa</option>
              <option value="CARD">Card</option>
            </select>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-zinc-500" aria-label="Available payment methods">
              <span className="inline-flex items-center gap-1.5"><Banknote className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Cash</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone className="h-4 w-4 text-green-600" aria-hidden="true" /> M-Pesa</span>
              <span className="inline-flex items-center gap-1.5"><CreditCard className="h-4 w-4 text-sky-600" aria-hidden="true" /> Card</span>
            </div>
          </label>
          {paymentMethod === 'MPESA' && (
            <label className="block text-xs font-semibold text-zinc-700">
              M-Pesa Code
              <input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value.toUpperCase())} placeholder="e.g. SKJ48X9P21" className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm uppercase outline-none focus:border-[#FF6A00]" />
            </label>
          )}
          {paymentMethod === 'CASH' && (
            <label className="block text-xs font-semibold text-zinc-700">
              Cash Received (KES)
              <input type="number" min={0} value={cashTendered} onChange={(e) => setCashTendered(num(e.target.value))} className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]" />
              <span className="mt-1 block text-[11px] text-zinc-500">Change: <strong className="tabular-nums text-zinc-800">{fmtKES(changeDue)}</strong></span>
            </label>
          )}
        </div>
      </CheckoutCart>
      {receipt && <ReceiptPreview data={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · Retail Shop"
        title="Retail Shop POS"
        description="Sell accessories and store products with live stock checks and 58mm/80mm thermal receipts."
        icon={ShoppingBag}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowHistory(true)} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]">
              <History className="h-4 w-4 text-[#FF6A00]" /> Reprint ({receiptHistory.length})
            </button>
            <button type="button" onClick={loadHeld} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]">
              <PauseCircle className="h-4 w-4" /> Recall Bill
            </button>
          </div>
        }
      />

      {msg && (
        <div role={msg.type === 'err' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {msg.text}
        </div>
      )}

      {pendingUndo && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>Clearing held bill <strong>{pendingUndo.label}</strong> in 5 seconds...</span>
          <button
            type="button"
            onClick={undoPending}
            className="min-h-[44px] rounded-xl border border-amber-300 bg-white px-4 text-xs font-bold uppercase tracking-wider text-amber-900 hover:bg-amber-100"
          >
            Undo
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] 3xl:grid-cols-[minmax(0,1fr)_420px_340px]">
        <div className="min-w-0 rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
          <div className="border-b border-zinc-100 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6A00]">Catalogue</p>
                <h2 className="mt-0.5 text-lg font-bold text-zinc-900">Store Products</h2>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or barcode..." className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-[#FF6A00]" />
              </div>
            </div>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                {[...Array(6)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-100 bg-[#FAF9F7]" />)}
              </div>
            ) : (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                {filtered.map((p) => {
                  const out = p.track_stock !== false && num(p.stock_level) <= 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => !out && addProduct(p)}
                      disabled={out}
                      className={`rounded-xl border p-4 text-left transition ${out ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 opacity-60' : 'border-zinc-200/80 bg-white hover:border-[#FED7AA] hover:bg-[#FFF9F2]/50 hover:shadow-sm'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-zinc-900">{p.name}</p>
                          <p className="mt-0.5 text-[11px] uppercase tracking-wider text-zinc-500">{p.category}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${out ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {out ? 'Out' : num(p.stock_level)}
                        </span>
                      </div>
                      <p className="mt-4 text-base font-bold tabular-nums text-[#FF6A00]">{fmtKES(num(p.price))}</p>
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <div className="col-span-full rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-4 py-10 text-center">
                    <p className="text-sm font-semibold text-zinc-700">{MESSAGES.emptyInventory}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <PosCartDrawer itemCount={cartCount} total={totals.total}>{cartPanel}</PosCartDrawer>
        </div>

        {/* Live Held Bills Rail (shown simultaneously on >=1920px monitors) */}
        <div className="hidden 3xl:block 3xl:sticky 3xl:top-20 3xl:max-h-[calc(100dvh-6rem)]">
          <LiveHeldBillsRail
            title="Held Bills"
            bills={heldBills.map<LiveHeldBillItem>((b) => {
              const label = b.id.slice(0, 8).toUpperCase();
              const dec = evaluateClearHeldBill(
                {
                  userId: livePerms.userId || userId,
                  role: livePerms.subject.role,
                  isSuperAdmin: livePerms.subject.isSuperAdmin,
                  isActive: isAccountActive(livePerms.subject),
                  hasClearPermission: livePerms.can('held_bills_clear'),
                  assignedUnits: livePerms.subject.assignedUnits,
                },
                {
                  id: b.id,
                  type: b.type || 'STORE',
                  status: b.status || 'PENDING',
                  payment_status: b.payment_status,
                  cashier_id: b.cashier_id,
                },
              );
              return {
                id: b.id,
                label,
                sublabel: b.customer_name || 'Retail Shop',
                total: num(b.total),
                itemsCount: Array.isArray(b.items) ? b.items.length : 0,
                timestampMs: b.timestamp_ms,
                createdAt: b.created_at,
                canClear: dec.allowed,
                clearDisabledReason: dec.allowed ? undefined : MESSAGES.heldBillClearDenied,
              };
            })}
            loading={heldLoading}
            busyId={clearBusyId}
            activeOrderId={editingOrderId}
            onRecall={(id) => {
              const target = heldBills.find((b) => b.id === id);
              if (target) recallBill(target);
            }}
            onClear={(id, label, total) => setClearTarget({ id, label, total })}
            onRefresh={() => void fetchHeldBills(false)}
          />
        </div>
      </div>

      {showHeld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Saved retail bills">
          <div className="w-full max-w-2xl rounded-2xl border border-[#FFEDD5] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Recall Saved Bill</h3>
                <p className="text-xs text-zinc-500">Pick a saved bill to continue checking it out.</p>
              </div>
              <button type="button" onClick={() => setShowHeld(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-[#FFF7ED]"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-4">
              {heldBills.length === 0 ? (
                <p className="py-10 text-center text-sm text-zinc-500">No saved retail bills right now.</p>
              ) : (
                heldBills.map((b) => {
                  const label = b.id.slice(0, 8).toUpperCase();
                  const dec = evaluateClearHeldBill(
                    {
                      userId: livePerms.userId || userId,
                      role: livePerms.subject.role,
                      isSuperAdmin: livePerms.subject.isSuperAdmin,
                      isActive: isAccountActive(livePerms.subject),
                      hasClearPermission: livePerms.can('held_bills_clear'),
                      assignedUnits: livePerms.subject.assignedUnits,
                    },
                    {
                      id: b.id,
                      type: b.type || 'STORE',
                      status: b.status || 'PENDING',
                      payment_status: b.payment_status,
                      cashier_id: b.cashier_id,
                    },
                  );
                  return (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3">
                    <div>
                      <p className="text-sm font-bold text-zinc-900">{label} {b.customer_name ? `· ${b.customer_name}` : ''}</p>
                      <p className="text-[11px] text-zinc-500">{fmtDate(num(b.timestamp_ms) || b.created_at)} · {Array.isArray(b.items) ? b.items.length : 0} item(s)</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums text-zinc-900">{fmtKES(num(b.total))}</span>
                      <button type="button" onClick={() => recallBill(b)} className="min-h-[44px] rounded-xl bg-[#FF6A00] px-4 text-xs font-bold text-white hover:bg-[#EA580C]">Recall</button>
                      <ClearHeldBillButton
                        label={label}
                        disabled={!dec.allowed}
                        busy={clearBusyId === b.id}
                        disabledReason={MESSAGES.heldBillClearDenied}
                        onClick={() => setClearTarget({ id: b.id, label, total: num(b.total) })}
                      />
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Reprint retail receipts">
          <div className="w-full max-w-2xl rounded-2xl border border-[#FFEDD5] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Reprint Recent Receipts</h3>
                <p className="text-xs text-zinc-500">Reprinting makes a duplicate copy only — no extra sale is created.</p>
              </div>
              <button type="button" onClick={() => setShowHistory(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-[#FFF7ED]"><X className="h-4 w-4" /></button>
            </div>
            <div className="border-b border-zinc-100 px-4 py-2.5">
              <PeriodStationBar
                period={historyPeriod}
                onPeriodChange={setHistoryPeriod}
                showStation={false}
                compact
              />
            </div>
            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-4">
              {(() => {
                const bounds = getPeriodBounds(historyPeriod);
                const visibleHistory = receiptHistory.filter((h) => matchesPeriod(h.timestamp, bounds));
                if (visibleHistory.length === 0) {
                  return <p className="py-10 text-center text-sm text-zinc-500">{MESSAGES.emptySales}</p>;
                }
                return visibleHistory.map((h) => (
                  <div key={h.receiptNumber || h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-zinc-900">{h.receiptNumber || h.id}</p>
                      <p className="text-[11px] text-zinc-500">{fmtDate(h.timestamp)} · {h.paymentMethod} · {h.items.length} item(s)</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold tabular-nums text-zinc-900">{fmtKES(h.total)}</span>
                      <button type="button" onClick={() => handleReprint(h)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold text-white hover:bg-[#EA580C]">
                        <Printer className="h-3.5 w-3.5" /> Reprint
                      </button>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      <ClearHeldBillDialog
        open={Boolean(clearTarget)}
        label={clearTarget?.label || ''}
        total={clearTarget?.total || 0}
        busy={Boolean(clearTarget && clearBusyId === clearTarget.id)}
        onCancel={() => setClearTarget(null)}
        onConfirm={() => {
          if (!clearTarget) return;
          scheduleClear(clearTarget.id, clearTarget.label);
          setClearTarget(null);
        }}
      />

      <ReceiptDialog
        data={receipt}
        open={receiptDialogOpen}
        onClose={() => setReceiptDialogOpen(false)}
        onNewSale={() => {
          setReceiptDialogOpen(false);
          clear();
        }}
      />
      <DailyXReportButton />
    </div>
  );
}
