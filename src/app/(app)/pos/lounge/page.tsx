'use client';

import { DailyXReportButton } from '@/components/pos/daily-x-report-button';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { cartTotal, makeId, type CartLine } from '@/lib/pos';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { getPeriodBounds, matchesPeriod, type PeriodFilter } from '@/lib/period-filters';
import { PeriodStationBar } from '@/components/filters/period-station-bar';
import { generateReceiptNumber } from '@/lib/business-config';
import type { ReceiptData } from '@/lib/receipt-utils';
import { loadReceiptHistory, markReceiptReprinted, saveReceiptToHistory } from '@/lib/receipt-history';
import { buildReceiptFromOrder } from '@/lib/receipt-builder';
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
import { History, PauseCircle, Printer, Search, UtensilsCrossed, X, Banknote, Smartphone, CreditCard } from 'lucide-react';

type Product = { id: string; name: string; category: string; price: number; stock_level: number; unit: string; department: string | null; track_stock: boolean; image_url: string | null };
type HeldBill = { id: string; type?: string | null; payment_status?: string | null; cashier_id?: string | null; total: number | null; timestamp_ms: number | null; created_at: string | null; items: unknown; discount: number | null; customer_name: string | null; status: string | null; prep_status: string | null; kitchen_status: string | null; payment_method: string | null };

export default function LoungePOS() {
  const supabase = getSupabaseBrowserClient();
  const livePerms = useLivePermissions();
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [holdBusy, setHoldBusy] = useState(false);
  const [kitchenBusy, setKitchenBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);
  const [receiptHistory, setReceiptHistory] = useState<ReceiptData[]>([]);
  const [historyPeriod, setHistoryPeriod] = useState<PeriodFilter>('ALL_TIME');
  const [showReprint, setShowReprint] = useState(false);
  const saleInFlightRef = useRef(false);
  const holdInFlightRef = useRef(false);
  const removedHeldRef = useRef<Map<string, HeldBill>>(new Map());
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [heldLoading, setHeldLoading] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [clearTarget, setClearTarget] = useState<{ id: string; label: string; total: number } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [cashierName, setCashierName] = useState<string>('Staff');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [kitchenSent, setKitchenSent] = useState(false);

  const refreshProducts = useCallback(async () => {
    const { data, error } = await supabase
      .from('inventory')
      .select('id,name,category,price,stock_level,unit,department,track_stock,image_url')
      .eq('archived', false)
      .eq('unit', 'LOUNGE')
      .order('name');
    if (error) {
      setMsg({ type: 'err', text: friendlyError(error, "We couldn't load lounge items right now. Please refresh.", 'LOUNGE_PRODUCTS_LOAD') });
      return;
    }
    setProducts((data || []) as Product[]);
  }, [supabase]);

  const fetchHeldBills = useCallback(async (openModal = false) => {
    setHeldLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('id,type,payment_status,cashier_id,total,timestamp_ms,created_at,items,discount,customer_name,status,prep_status,kitchen_status,payment_method')
        .eq('status', 'PENDING')
        .eq('type', 'LOUNGE')
        .order('timestamp_ms', { ascending: false })
        .limit(50);
      if (error) {
        if (openModal) {
          setMsg({ type: 'err', text: friendlyError(error, "We couldn't load saved bills right now.", 'LOUNGE_HELD_LOAD') });
        }
        return;
      }
      setHeldBills((data || []) as HeldBill[]);
      if (openModal) setShowHeld(true);
    } finally {
      setHeldLoading(false);
    }
  }, [supabase]);

  const reconcileHistory = useCallback(async () => {
    const local = loadReceiptHistory('LOUNGE');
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
    let mounted = true;
    setReceiptHistory(loadReceiptHistory('LOUNGE'));
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (profile?.display_name) setCashierName(profile.display_name);
      }
      if (!mounted) return;
      await Promise.all([refreshProducts(), fetchHeldBills(false), reconcileHistory()]);
      if (mounted) setLoading(false);
    })();
    return () => { mounted = false; };
  }, [supabase, refreshProducts, fetchHeldBills, reconcileHistory]);

  useRealtimeTable({ table: 'inventory', filter: 'unit=eq.LOUNGE', onChange: refreshProducts, onRefetch: refreshProducts });
  useRealtimeTable<HeldBill>({
    table: 'orders',
    filter: 'type=eq.LOUNGE',
    onChange: (payload) => {
      setHeldBills((prev) => mergeHeldBillEvent(prev, payload, 'LOUNGE'));
    },
    onRefetch: () => void fetchHeldBills(false),
  });

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean))).sort()], [products]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter(p => (category === 'All' || p.category === category) && (!term || `${p.name} ${p.category}`.toLowerCase().includes(term)));
  }, [products, q, category]);

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;
  const cartCount = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  function addProduct(p: Product) {
    setCart(prev => {
      const found = prev.find(l => l.productId === p.id);
      const nextQty = (found?.quantity || 0) + 1;
      if (p.track_stock !== false && nextQty > num(p.stock_level)) {
        setMsg({ type: 'err', text: `Insufficient stock for ${p.name}. Available: ${num(p.stock_level)}` });
        return prev;
      }
      if (found) return prev.map(l => l.productId === p.id ? { ...l, quantity: nextQty } : l);
      return [...prev, { productId: p.id, name: p.name, price: num(p.price), quantity: 1, category: p.category, department: p.department, trackStock: p.track_stock !== false, stockLevel: num(p.stock_level) }];
    });
  }
  function updateQty(id: string, delta: number) {
    setCart(prev => prev.map(l => l.productId === id ? { ...l, quantity: l.quantity + delta } : l).filter(l => l.quantity > 0));
  }
  function removeLine(id: string) { setCart(prev => prev.filter(l => l.productId !== id)); }
  function undoRemove(line: CartLine, index: number) { setCart(prev => { const next = [...prev]; next.splice(Math.min(index, next.length), 0, line); return next; }); }
  function resetOrderState() { setEditingOrderId(null); setKitchenSent(false); }
  function clearCart() { setCart([]); setDiscount(0); setCashTendered(0); setPaymentRef(''); setTableNumber(''); setMsg(null); resetOrderState(); }

  function buildOrderItems(status: 'DRAFT' | 'COMMITTED') {
    return cart.map((l) => ({
      productId: l.productId,
      name: l.name,
      price: l.price,
      quantity: l.quantity,
      category: l.category,
      department: l.department || 'LOUNGE',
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
          body: JSON.stringify({ orderId, reason: 'Cleared from Lounge POS' }),
        });
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !body.ok) {
          return { ok: false, error: body.error || MESSAGES.heldBillClearFailed };
        }
        removedHeldRef.current.delete(orderId);
        if (editingOrderId === orderId) resetOrderState();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyError(err, MESSAGES.heldBillClearFailed, 'LOUNGE_CLEAR_HELD') };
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
    const items = Array.isArray(order.items) ? (order.items as any[]) : [];
    setCart(items.map((it: any) => ({
      productId: String(it.productId || it.id || ''),
      name: String(it.name || 'Item'),
      price: num(it.price),
      quantity: Math.max(1, num(it.quantity, 1)),
      category: String(it.category || 'General'),
      department: it.department || 'LOUNGE',
      trackStock: true,
    })));
    setDiscount(num(order.discount));
    setPaymentMethod(order.payment_method || 'CASH');
    setEditingOrderId(order.id);
    setKitchenSent(order.prep_status === 'NEW' || order.kitchen_status === 'NEW' || order.prep_status === 'PREPARING' || order.prep_status === 'READY');
    setShowHeld(false);
    setMsg({ type: 'ok', text: `Recalled lounge bill ${String(order.id).slice(0, 8)}. ${order.prep_status ? `Kitchen status: ${order.prep_status}.` : ''} Completing checkout will update this same order.` });
  }

  async function savePendingOrder(opts: { kitchen: boolean }) {
    if (cart.length === 0) return null;
    const now = Date.now();
    const payload: Record<string, unknown> = {
      type: 'LOUNGE',
      department: 'LOUNGE',
      status: 'PENDING',
      total: totals.total,
      discount: totals.discount,
      payment_method: paymentMethod,
      cashier_id: userId,
      cashier_name: cashierName,
      timestamp_ms: now,
      updated_at_ms: now,
      items: buildOrderItems('DRAFT'),
    };
    if (opts.kitchen) {
      // Existing schema: prep_status allows NULL/NEW/PREPARING/READY/SERVED.
      // Set both prep_status and kitchen_status for compatibility with existing columns.
      payload.prep_status = 'NEW';
      payload.kitchen_status = 'NEW';
    }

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
      return editingOrderId;
    }

    const orderId = makeId();
    const { error } = await supabase.from('orders').insert({ id: orderId, ...payload, created_at: new Date(now).toISOString() });
    if (error) throw error;
    return orderId;
  }

  async function holdBill() {
    if (cart.length === 0 || busy || holdBusy || kitchenBusy || holdInFlightRef.current) return;
    holdInFlightRef.current = true;
    setHoldBusy(true); setMsg(null);
    const wasEditing = Boolean(editingOrderId);
    try {
      const orderId = await savePendingOrder({ kitchen: false });
      if (!orderId) return;
      try {
        const provisional = buildReceiptFromOrder({
          id: orderId,
          type: 'LOUNGE',
          status: 'PENDING',
          total: totals.total,
          discount: totals.discount,
          payment_method: paymentMethod,
          cashier_name: cashierName,
          table_number: tableNumber.trim() || null,
          timestamp_ms: Date.now(),
          items: buildOrderItems('DRAFT'),
        });
        setReceipt(provisional);
        setReceiptDialogOpen(true);
      } catch (rErr) {
        console.warn('[LOUNGE_PROVISIONAL_RECEIPT]', rErr);
      }
      setEditingOrderId(null);
      setKitchenSent(false);
      clearCart();
      setMsg({ type: 'ok', text: wasEditing ? MESSAGES.billUpdated : MESSAGES.billHeld });
      void fetchHeldBills(false);
    } catch (e: any) {
      setMsg({ type: 'err', text: friendlyError(e, "We couldn't save this bill. Please try again.", 'LOUNGE_HOLD') });
    } finally {
      holdInFlightRef.current = false;
      setHoldBusy(false);
    }
  }

  async function sendToKitchen() {
    if (cart.length === 0 || busy || holdBusy || kitchenBusy) return;
    setKitchenBusy(true); setMsg(null);
    try {
      const orderId = await savePendingOrder({ kitchen: true });
      if (!orderId) return;
      setEditingOrderId(orderId);
      setKitchenSent(true);
      setMsg({ type: 'ok', text: kitchenSent ? `Kitchen order updated (${orderId.slice(0, 8)}).` : `Sent to kitchen (${orderId.slice(0, 8)}). Bill is still unpaid and recallable.` });
    } catch (e: any) {
      setMsg({ type: 'err', text: friendlyError(e, "We couldn't send this order to the kitchen. Please try again.", 'LOUNGE_KITCHEN') });
    } finally {
      setKitchenBusy(false);
    }
  }

  async function completeSale() {
    if (cart.length === 0 || busy || holdBusy || kitchenBusy || saleInFlightRef.current) return;
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) { setMsg({ type: 'err', text: 'Cash tendered is less than total.' }); return; }
    if (paymentMethod === 'MPESA' && !paymentRef.trim()) { setMsg({ type: 'err', text: 'Enter the M-Pesa transaction reference.' }); return; }
    saleInFlightRef.current = true;
    // Stock check before payment completion (always release lock if returning early!)
    for (const line of cart) {
      if (line.trackStock === false) continue;
      const { data: inv, error: invErr } = await supabase.from('inventory').select('stock_level,track_stock,name').eq('id', line.productId).maybeSingle();
      if (invErr) {
        saleInFlightRef.current = false;
        setMsg({ type: 'err', text: friendlyError(invErr, "We couldn't check stock availability right now. Please try again.", 'LOUNGE_STOCK_CHECK') });
        return;
      }
      if (inv && inv.track_stock !== false && num(inv.stock_level) < num(line.quantity)) {
        saleInFlightRef.current = false;
        setMsg({ type: 'err', text: `Insufficient stock for ${line.name}. Available: ${num(inv.stock_level)}` });
        return;
      }
    }
    setBusy(true); setMsg(null);
    try {
      const now = Date.now();
      const orderPayload: Record<string, unknown> = {
        type: 'LOUNGE',
        department: 'LOUNGE',
        status: 'PAID',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        payment_ref: paymentRef.trim() || null,
        table_number: tableNumber.trim() || null,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        paid_at: now,
        updated_at_ms: now,
        cash_tendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
        change_due: paymentMethod === 'CASH' ? changeDue : null,
        payment_status: 'PAID',
        items: buildOrderItems('COMMITTED'),
      };
      // Keep prep_status as-is if already sent to kitchen; do not invent values.
      // If never sent, leave kitchen fields untouched (null).
      if (kitchenSent) {
        // preserve NEW/PREPARING/READY state by not overwriting it here.
        // kitchen_status remains as previously set.
      }

      let orderId = editingOrderId;
      if (editingOrderId) {
        const { error } = await supabase.from('orders').update(orderPayload).eq('id', editingOrderId).eq('status', 'PENDING');
        if (error) throw error;
      } else {
        orderId = makeId();
        const { error } = await supabase.from('orders').insert({ id: orderId, ...orderPayload, created_at: new Date(now).toISOString() });
        if (error) throw error;
      }

      // Deduct stock for tracked items (only on completed checkout).
      for (const line of cart) {
        if (line.trackStock === false) continue;
        const { data: inv } = await supabase.from('inventory').select('stock_level,track_stock').eq('id', line.productId).maybeSingle();
        if (inv && inv.track_stock !== false) {
          const newLevel = num(inv.stock_level) - num(line.quantity);
          await supabase.from('inventory').update({ stock_level: newLevel, updated_at_ms: Date.now() }).eq('id', line.productId);
        }
      }

      try {
        const receiptNumber = generateReceiptNumber('LOUNGE', orderId);
        const nextReceipt: ReceiptData = {
          id: String(orderId),
          receiptNumber,
          type: 'LOUNGE',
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
          tableNumber: tableNumber.trim() || null,
          timestamp: now,
          isReprint: false,
        };
        setReceipt(nextReceipt);
        setReceiptHistory(saveReceiptToHistory('LOUNGE', nextReceipt));
        setReceiptDialogOpen(true);
        setMsg({ type: 'ok', text: `${MESSAGES.saleCompleted} Receipt ${receiptNumber}.` });
      } catch (rErr) {
        console.warn('[LOUNGE_RECEIPT_ERROR]', rErr);
        setMsg({ type: 'ok', text: "Sale completed. We couldn't show the receipt right now. You can open it from Sales history." });
      }
      clearCart();
      resetOrderState();
    } catch (e: any) {
      setMsg({ type: 'err', text: friendlyError(e, "We couldn't complete this sale. Please try again.", 'LOUNGE_CHECKOUT') });
    } finally {
      saleInFlightRef.current = false;
      setBusy(false);
    }
  }

  function handleReprint(entry: ReceiptData) {
    const key = entry.receiptNumber || entry.id;
    setReceiptHistory(markReceiptReprinted('LOUNGE', key));
    setReceipt({ ...entry, isReprint: true });
    setReceiptDialogOpen(true);
    setShowReprint(false);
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
        onClear={clearCart}
        onHold={holdBill}
        onCheckout={completeSale}
        holdLabel={editingOrderId ? 'Update Hold' : 'Hold'}
        checkoutLabel="Checkout"
        onSecondary={sendToKitchen}
        secondaryLabel={kitchenSent ? 'Resend / Update' : 'Send to Kitchen'}
        showSecondary={true}
        secondaryLoading={kitchenBusy}
        secondaryDisabled={cart.length === 0 || busy || holdBusy}
        secondaryDisabledReason={cart.length === 0 ? 'Add items before sending to kitchen.' : undefined}
        holdLoading={holdBusy}
        checkoutLoading={busy}
        checkoutDisabled={cart.length === 0}
        checkoutDisabledReason={cart.length === 0 ? 'Add items to the cart to continue.' : undefined}
        ariaLabel="Lounge checkout cart"
      >
        <div className="space-y-3">
          {kitchenSent && editingOrderId && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              <span className="font-semibold">Kitchen order sent</span> (#{editingOrderId.slice(0, 8)}). You can resend/update, or checkout to complete the same bill.
            </div>
          )}
          <label className="block text-xs font-medium text-zinc-700">Table Number (optional)
            <input value={tableNumber} onChange={e => setTableNumber(e.target.value)} placeholder="e.g. T4" className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <label className="block text-xs font-medium text-zinc-700">Discount (KES)
            <input type="number" min={0} value={discount} onChange={e => setDiscount(num(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <label className="block text-xs font-medium text-zinc-700">Payment method
            <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20">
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
            <label className="block text-xs font-medium text-zinc-700">M-Pesa Reference
              <input value={paymentRef} onChange={e => setPaymentRef(e.target.value.toUpperCase())} placeholder="e.g. SKJ48X9P21" className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
            </label>
          )}
          {paymentMethod === 'CASH' && (
            <label className="block text-xs font-medium text-zinc-700">Cash tendered
              <input type="number" min={0} value={cashTendered} onChange={e => setCashTendered(num(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              <span className="mt-1 block text-[11px] text-zinc-500">Change: <span className="font-medium tabular-nums text-zinc-700">{fmtKES(changeDue)}</span></span>
            </label>
          )}
        </div>
      </CheckoutCart>

      {receipt && (
        <ReceiptPreview data={receipt} onClose={() => setReceipt(null)} />
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · Lounge"
        title="Lounge POS"
        description="Sell lounge products, route orders to Kitchen Board, capture M-Pesa references, and print 58mm/80mm thermal receipts."
        icon={UtensilsCrossed}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowReprint(true)} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]">
              <History className="h-4 w-4 text-[#FF6A00]" /> Reprint ({receiptHistory.length})
            </button>
            <button type="button" onClick={loadHeld} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C]">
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
        <div className="min-w-0 rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-100 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Catalogue</p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">Products</h2>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products..." className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </div>
            </div>
            <div className="mt-4 -mx-1 overflow-x-auto px-1 pb-1">
              <div className="flex min-w-max gap-2">
                {categories.map(c => (
                  <button key={c} type="button" onClick={() => setCategory(c)} className={`min-h-[44px] rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] transition ${category === c ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="p-5">
            {loading ? (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">{[...Array(6)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-100 bg-zinc-50" />)}</div>
            ) : (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                {filtered.map(p => {
                  const out = p.track_stock !== false && num(p.stock_level) <= 0;
                  return (
                    <button key={p.id} type="button" onClick={() => !out && addProduct(p)} disabled={out} className={`rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${out ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 opacity-60' : 'border-zinc-200 bg-white hover:border-[#F97316]/40 hover:shadow-sm'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{p.name}</p>
                          <p className="mt-0.5 text-[11px] uppercase tracking-[0.04em] text-zinc-500">{p.category}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${out ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{out ? 'Out' : `${num(p.stock_level)}`}</span>
                      </div>
                      <p className="mt-4 text-base font-bold tabular-nums text-[#F97316]">{fmtKES(num(p.price))}</p>
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <div className="col-span-full rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
                    <p className="text-sm font-medium text-zinc-700">No products found</p>
                    <p className="mt-1 text-xs text-zinc-500">Try a different search or category.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <PosCartDrawer itemCount={cartCount} total={totals.total}>
            {cartPanel}
          </PosCartDrawer>
        </div>

        {/* Live Held Bills Rail (shown simultaneously on >=1920px monitors) */}
        <div className="hidden 3xl:block 3xl:sticky 3xl:top-20 3xl:max-h-[calc(100dvh-6rem)]">
          <LiveHeldBillsRail
            title="Held Bills"
            bills={heldBills.map<LiveHeldBillItem>((b) => {
              const label = b.customer_name ? `${String(b.id).slice(0, 8)} (${b.customer_name})` : String(b.id).slice(0, 8);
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
                  type: b.type || 'LOUNGE',
                  status: b.status || 'PENDING',
                  payment_status: b.payment_status,
                  cashier_id: b.cashier_id,
                },
              );
              const kitchen = b.prep_status === 'NEW' || b.kitchen_status === 'NEW' || b.prep_status === 'PREPARING' || b.prep_status === 'READY';
              return {
                id: b.id,
                label,
                sublabel: 'Lounge',
                total: num(b.total),
                itemsCount: Array.isArray(b.items) ? b.items.length : 0,
                timestampMs: b.timestamp_ms,
                createdAt: b.created_at,
                badge: kitchen ? `Kitchen: ${b.prep_status || b.kitchen_status || 'NEW'}` : null,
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

      {showReprint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Reprint lounge receipts">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Lounge Receipt Reprint History</h3>
                <p className="text-xs text-zinc-500">Reprinting creates a duplicate slip only — no new order or stock deduction.</p>
              </div>
              <button type="button" onClick={() => setShowReprint(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"><X className="h-4 w-4" /></button>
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
                      <p className="text-[11px] text-zinc-500">{h.timestamp ? new Date(h.timestamp).toLocaleString('en-KE') : '—'} · {h.paymentMethod} {h.tableNumber ? `· Table ${h.tableNumber}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold tabular-nums text-zinc-900">{fmtKES(h.total)}</span>
                      <button type="button" onClick={() => handleReprint(h)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold text-white hover:bg-[#EA580C]"><Printer className="h-3.5 w-3.5" /> Reprint</button>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      {showHeld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-label="Recall held lounge bills">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="font-semibold text-zinc-900">Recall Lounge Bill</h3>
                <p className="mt-0.5 text-xs text-zinc-500">Select a held bill to restore it. Checkout will complete the same order.</p>
              </div>
              <button onClick={() => setShowHeld(false)} className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-zinc-500 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">Close</button>
            </div>
            <div className="max-h-[60vh] overflow-auto p-4">
              {heldBills.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-zinc-700">No held lounge bills</p>
                  <p className="mt-1 text-xs text-zinc-500">Held and kitchen-pending bills will appear here.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {heldBills.map(b => {
                    const itemsCount = Array.isArray(b.items) ? b.items.length : 0;
                    const label = b.customer_name ? `${String(b.id).slice(0, 8)} (${b.customer_name})` : String(b.id).slice(0, 8);
                    const kitchen = b.prep_status === 'NEW' || b.kitchen_status === 'NEW' || b.prep_status === 'PREPARING' || b.prep_status === 'READY';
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
                        type: b.type || 'LOUNGE',
                        status: b.status || 'PENDING',
                        payment_status: b.payment_status,
                        cashier_id: b.cashier_id,
                      },
                    );
                    return (
                      <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 p-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900">{String(b.id).slice(0, 8)} {b.customer_name ? <span className="font-normal text-zinc-500">· {b.customer_name}</span> : null}</p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {b.timestamp_ms ? new Date(num(b.timestamp_ms)).toLocaleString('en-KE') : (b.created_at ? new Date(b.created_at).toLocaleString('en-KE') : '—')}
                            {' · '}{itemsCount} items
                            {kitchen ? <span className="ml-2 inline-flex rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">Kitchen: {b.prep_status || b.kitchen_status || 'NEW'}</span> : null}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold tabular-nums text-zinc-900">{fmtKES(num(b.total))}</span>
                          <button type="button" onClick={() => recallBill(b)} className="min-h-[44px] rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-white hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400">Recall</button>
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
                  })}
                </div>
              )}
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
          clearCart();
        }}
      />
      <DailyXReportButton />
    </div>
  );
}
