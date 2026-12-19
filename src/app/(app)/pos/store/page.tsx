'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { History, Plus, Printer, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { fmtKES, num } from '@/lib/utils';
import { cartTotal, makeId, type CartLine } from '@/lib/pos';
import { generateReceiptNumber } from '@/lib/business-config';
import type { ReceiptData } from '@/lib/receipt-utils';
import { loadReceiptHistory, markReceiptReprinted, saveReceiptToHistory } from '@/lib/receipt-history';
import { CheckoutCart } from '@/components/pos/checkout-cart';
import { PosCartDrawer } from '@/components/pos/pos-cart-drawer';
import { ReceiptPreview } from '@/components/pos/receipt-preview';
import { PageHeader } from '@/components/ui/page-header';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Retail Shop POS (Phase 2 #8 + Phase 11).
 *
 * Live Supabase `inventory` and `orders` selling workflows have been removed from this page.
 * Receipt generation, 58mm/80mm thermal printing, TXT export, M-Pesa ref capture, and
 * duplicate-free reprinting are fully restored using local session state.
 */
export default function StorePOS() {
  const [cashierName, setCashierName] = useState('Staff');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('Retail');
  const [itemPrice, setItemPrice] = useState('');
  const [itemQty, setItemQty] = useState('1');

  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [cashTendered, setCashTendered] = useState(0);

  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [history, setHistory] = useState<ReceiptData[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const checkoutLockRef = useRef(false);

  useEffect(() => {
    setHistory(loadReceiptHistory('STORE'));
    const supabase = getSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.user_metadata?.full_name) setCashierName(String(user.user_metadata.full_name));
      else if (user?.email) setCashierName(user.email.split('@')[0]);
    });
  }, []);

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;
  const cartCount = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  function addCustomItem(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = itemName.trim();
    const price = num(itemPrice);
    const qty = Math.max(1, num(itemQty, 1));
    if (!cleanName || price <= 0) {
      setMsg({ type: 'err', text: 'Enter a valid item name and unit price greater than 0.' });
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        productId: makeId(),
        name: cleanName,
        price,
        quantity: qty,
        category: itemCategory.trim() || 'Retail',
        department: 'STORE',
        trackStock: false,
      },
    ]);
    setItemName('');
    setItemPrice('');
    setItemQty('1');
    setMsg(null);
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
    setCustomerName('');
    setMsg(null);
  }

  function generateReceipt() {
    if (cart.length === 0 || checkoutLockRef.current) return;
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) {
      setMsg({ type: 'err', text: 'Cash tendered is less than the total due.' });
      return;
    }
    if (paymentMethod === 'MPESA' && !paymentRef.trim()) {
      setMsg({ type: 'err', text: 'Enter the M-Pesa transaction reference code.' });
      return;
    }

    checkoutLockRef.current = true;
    try {
      const id = makeId();
      const now = Date.now();
      const receiptNumber = generateReceiptNumber('STORE', id);
      const nextReceipt: ReceiptData = {
        id,
        receiptNumber,
        type: 'STORE',
        status: 'PAID',
        items: cart.map((l) => ({
          productId: l.productId,
          name: l.name,
          price: l.price,
          quantity: l.quantity,
          category: l.category,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        total: totals.total,
        paymentMethod,
        paymentRef: paymentRef.trim() || null,
        cashTendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
        changeDue: paymentMethod === 'CASH' ? changeDue : null,
        balanceDue: 0,
        cashierName,
        customerName: customerName.trim() || null,
        timestamp: now,
        isReprint: false,
      };
      setReceipt(nextReceipt);
      setHistory(saveReceiptToHistory('STORE', nextReceipt));
      setMsg({ type: 'ok', text: `Receipt ${receiptNumber} generated (local session — no live Supabase inventory/orders written).` });
      clear();
    } finally {
      checkoutLockRef.current = false;
    }
  }

  function handleReprint(entry: ReceiptData) {
    const id = entry.receiptNumber || entry.id;
    setHistory(markReceiptReprinted('STORE', id));
    setReceipt({ ...entry, isReprint: true });
    setShowHistory(false);
    setMsg({ type: 'ok', text: `Opened duplicate reprint copy for ${id}. No duplicate transaction created.` });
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
        onCheckout={generateReceipt}
        checkoutLabel="Issue Receipt"
        checkoutDisabled={cart.length === 0}
        checkoutDisabledReason={cart.length === 0 ? 'Add items to generate a receipt.' : undefined}
        ariaLabel="Retail shop receipt cart"
      >
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-zinc-700">
            Customer Name (optional)
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Walk-in customer"
              className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Discount (KES)
            <input
              type="number"
              min={0}
              value={discount}
              onChange={(e) => setDiscount(num(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Payment Method
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
            >
              <option value="CASH">Cash</option>
              <option value="MPESA">M-Pesa</option>
              <option value="CARD">Card</option>
              <option value="MOBILE">Mobile</option>
            </select>
          </label>
          {paymentMethod === 'MPESA' && (
            <label className="block text-xs font-semibold text-zinc-700">
              M-Pesa Transaction Reference
              <input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value.toUpperCase())}
                placeholder="e.g. SKJ48X9P21"
                className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm uppercase outline-none focus:border-[#FF6A00]"
              />
            </label>
          )}
          {paymentMethod === 'CASH' && (
            <label className="block text-xs font-semibold text-zinc-700">
              Cash Tendered (KES)
              <input
                type="number"
                min={0}
                value={cashTendered}
                onChange={(e) => setCashTendered(num(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
              />
              <span className="mt-1 block text-[11px] text-zinc-500">
                Change: <strong className="tabular-nums text-zinc-800">{fmtKES(changeDue)}</strong>
              </span>
            </label>
          )}
        </div>
      </CheckoutCart>

      {receipt && (
        <ReceiptPreview
          data={receipt}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · Receipt Terminal"
        title="Retail Shop POS"
        description="Live Supabase inventory and order workflows have been removed from Retail POS. Issue local retail receipts with full 58mm/80mm thermal printing and duplicate-free reprinting."
        icon={ShoppingBag}
        dark
        actions={
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
          >
            <History className="h-4 w-4 text-[#FF6A00]" />
            Reprint Receipts ({history.length})
          </button>
        }
      />

      <div className="rounded-2xl border border-[#FFEDD5] bg-[#FFF9F2] px-5 py-3.5 text-xs text-zinc-700 shadow-sm">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A00]" />
          <p>
            <strong className="text-zinc-900">Offline / Receipt-Only Mode:</strong> Zero queries are sent to Supabase <code className="rounded bg-white px-1 py-0.5 text-[#C2410C] ring-1 ring-[#FFEDD5]">inventory</code> or <code className="rounded bg-white px-1 py-0.5 text-[#C2410C] ring-1 ring-[#FFEDD5]">orders</code>. Historical store records in the database remain completely untouched.
          </p>
        </div>
      </div>

      {msg && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
          {msg.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <form onSubmit={addCustomItem} className="h-fit space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6A00]">Manual Line Entry</p>
            <h2 className="mt-0.5 text-lg font-bold text-zinc-900">Add Retail Item to Receipt</h2>
            <p className="mt-1 text-xs text-zinc-500">Enter item details directly to build a thermal retail receipt.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
              Product / Accessory Name *
              <input
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Car Air Freshener, Microfibre Cloth"
                className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
              />
            </label>
            <label className="block text-xs font-semibold text-zinc-700">
              Category
              <input
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-zinc-700">
                Unit Price (KES) *
                <input
                  required
                  type="number"
                  min={1}
                  step="any"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                />
              </label>
              <label className="block text-xs font-semibold text-zinc-700">
                Quantity *
                <input
                  required
                  type="number"
                  min={1}
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                />
              </label>
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]"
          >
            <Plus className="h-4 w-4 text-white" /> Add to Receipt
          </button>
        </form>

        <div className="xl:sticky xl:top-20 xl:self-start">
          <PosCartDrawer itemCount={cartCount} total={totals.total}>
            {cartPanel}
          </PosCartDrawer>
        </div>
      </div>

      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Reprint retail receipts">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Retail Receipt Reprint History</h3>
                <p className="text-xs text-zinc-500">Reprinting marks the copy as DUPLICATE and creates zero new transactions.</p>
              </div>
              <button type="button" onClick={() => setShowHistory(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-4">
              {history.length === 0 ? (
                <p className="py-10 text-center text-sm text-zinc-500">No recent retail receipts in this session.</p>
              ) : (
                history.map((h) => (
                  <div key={h.receiptNumber || h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-zinc-900">{h.receiptNumber || h.id}</p>
                      <p className="text-[11px] text-zinc-500">
                        {h.timestamp ? new Date(h.timestamp).toLocaleString('en-KE') : '—'} · {h.paymentMethod} · {h.items.length} item(s)
                        {h.reprintCount ? ` · Reprinted ${h.reprintCount}×` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold tabular-nums text-zinc-900">{fmtKES(h.total)}</span>
                      <button
                        type="button"
                        onClick={() => handleReprint(h)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold text-white hover:bg-[#EA580C]"
                      >
                        <Printer className="h-3.5 w-3.5" /> Reprint
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
