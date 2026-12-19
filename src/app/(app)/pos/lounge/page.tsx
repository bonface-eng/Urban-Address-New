'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, num } from '@/lib/utils';
import { cartTotal, makeId, type CartLine } from '@/lib/pos';
import { Search, Plus, Minus, Trash2, Printer, PauseCircle } from 'lucide-react';

type Product = { id: string; name: string; category: string; price: number; stock_level: number; unit: string; department: string | null; track_stock: boolean; image_url: string | null };

export default function LoungePOS() {
  const supabase = getSupabaseBrowserClient();
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('All');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<any>(null);
  const [heldBills, setHeldBills] = useState<any[]>([]);
  const [showHeld, setShowHeld] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [cashierName, setCashierName] = useState<string>('Staff');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (profile?.display_name) setCashierName(profile.display_name);
      }
      const { data, error } = await supabase.from('inventory').select('id,name,category,price,stock_level,unit,department,track_stock,image_url').eq('archived', false).eq('unit', 'LOUNGE').order('name');
      if (!mounted) return;
      if (error) setMsg({ type: 'err', text: error.message });
      setProducts((data || []) as any);
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map(p => p.category).filter(Boolean))).sort()], [products]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter(p => (category === 'All' || p.category === category) && (!term || `${p.name} ${p.category}`.toLowerCase().includes(term)));
  }, [products, q, category]);

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;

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
  function clearCart() { setCart([]); setDiscount(0); setCashTendered(0); setReceipt(null); setMsg(null); }

  async function loadHeld() {
    if (!userId) return;
    const { data } = await supabase.from('orders').select('id,total,timestamp_ms,items,customer_name,status,type').eq('status', 'PENDING').eq('type', 'LOUNGE').order('timestamp_ms', { ascending: false }).limit(50);
    setHeldBills(data || []);
    setShowHeld(true);
  }

  async function holdBill() {
    if (cart.length === 0 || busy) return;
    setBusy(true); setMsg(null);
    try {
      const orderId = makeId();
      const now = Date.now();
      const payload: any = {
        id: orderId,
        type: 'LOUNGE',
        department: 'LOUNGE',
        status: 'PENDING',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        created_at: new Date(now).toISOString(),
        updated_at_ms: now,
        items: cart.map((l, i) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category, department: l.department || 'LOUNGE', status: 'DRAFT' })),
        branch_name: null,
      };
      const { error } = await supabase.from('orders').insert(payload);
      if (error) throw error;
      setMsg({ type: 'ok', text: `Bill held (${orderId.slice(0, 8)}).` });
      clearCart();
    } catch (e: any) { setMsg({ type: 'err', text: e?.message || 'Failed to hold bill.' }); }
    finally { setBusy(false); }
  }

  async function recallBill(order: any) {
    const items = Array.isArray(order.items) ? order.items : [];
    setCart(items.map((it: any) => ({ productId: it.productId, name: it.name, price: num(it.price), quantity: num(it.quantity), category: it.category || 'General', department: it.department || 'LOUNGE', trackStock: true })));
    setDiscount(num(order.discount));
    setShowHeld(false);
    setMsg({ type: 'ok', text: `Recalled bill ${String(order.id).slice(0, 8)}. Completing it will update the existing order.` });
    // mark that we are editing this order
    (window as any).__editingLoungeOrderId = order.id;
  }

  async function completeSale() {
    if (cart.length === 0 || busy) return;
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) { setMsg({ type: 'err', text: 'Cash tendered is less than total.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const now = Date.now();
      const editingId = (window as any).__editingLoungeOrderId || null;
      const orderPayload: any = {
        type: 'LOUNGE',
        department: 'LOUNGE',
        status: 'PAID',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        paid_at: now,
        updated_at_ms: now,
        cash_tendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
        change_due: paymentMethod === 'CASH' ? changeDue : null,
        payment_status: 'PAID',
        items: cart.map((l) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category, department: l.department || 'LOUNGE', status: 'COMMITTED' })),
      };
      let orderId = editingId;
      if (editingId) {
        const { error } = await supabase.from('orders').update(orderPayload).eq('id', editingId).eq('status', 'PENDING');
        if (error) throw error;
      } else {
        orderId = makeId();
        const { error } = await supabase.from('orders').insert({ id: orderId, ...orderPayload, created_at: new Date(now).toISOString() });
        if (error) throw error;
      }

      // Deduct stock for tracked items
      for (const line of cart) {
        if (line.trackStock === false) continue;
        const { data: inv } = await supabase.from('inventory').select('stock_level,track_stock').eq('id', line.productId).maybeSingle();
        if (inv && inv.track_stock !== false) {
          const newLevel = num(inv.stock_level) - num(line.quantity);
          await supabase.from('inventory').update({ stock_level: newLevel, updated_at_ms: Date.now() }).eq('id', line.productId);
        }
      }

      (window as any).__editingLoungeOrderId = null;
      setReceipt({ id: orderId, ...orderPayload, items: cart, createdAt: new Date(now).toLocaleString('en-KE') });
      setMsg({ type: 'ok', text: `Sale completed. Receipt ${String(orderId).slice(0, 8)}.` });
      setCart([]); setDiscount(0); setCashTendered(0);
    } catch (e: any) { setMsg({ type: 'err', text: e?.message || 'Failed to complete sale.' }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Operations</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Lounge POS</h1>
          <p className="mt-1 text-sm text-zinc-500">Sell lounge products using live Supabase inventory and orders.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadHeld} className="inline-flex h-10 items-center gap-2 rounded-md border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50"><PauseCircle className="h-4 w-4" /> Held Bills</button>
        </div>
      </div>

      {msg && <div className={`rounded-md border px-4 py-3 text-sm ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.text}</div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card className="min-w-0">
          <CardHeader className="gap-4 border-b border-zinc-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Products</CardTitle>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products..." className="h-10 w-64 rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map(c => (
                <button key={c} onClick={() => setCategory(c)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${category === c ? 'bg-primary text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'}`}>{c}</button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? <p className="py-10 text-center text-sm text-zinc-500">Loading products...</p> : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map(p => {
                  const out = p.track_stock !== false && num(p.stock_level) <= 0;
                  return (
                    <button key={p.id} onClick={() => !out && addProduct(p)} disabled={out} className={`rounded-xl border p-4 text-left transition ${out ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 opacity-60' : 'border-zinc-200 bg-white hover:border-primary/40 hover:shadow-sm'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{p.name}</p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">{p.category}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${out ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{out ? 'Out' : `${num(p.stock_level)}`}</span>
                      </div>
                      <p className="mt-3 text-sm font-semibold text-primary">{fmtKES(num(p.price))}</p>
                    </button>
                  );
                })}
                {filtered.length === 0 && <p className="col-span-full py-10 text-center text-sm text-zinc-500">No products found.</p>}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Current Bill</CardTitle></CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="space-y-3 max-h-[360px] overflow-auto pr-1">
                {cart.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">No items added.</p> : cart.map(line => (
                  <div key={line.productId} className="flex items-center gap-3 rounded-lg border border-zinc-100 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900">{line.name}</p>
                      <p className="text-[11px] text-zinc-500">{fmtKES(line.price)} each</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(line.productId, -1)} className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50"><Minus className="h-3 w-3" /></button>
                      <span className="w-7 text-center text-sm font-medium">{line.quantity}</span>
                      <button onClick={() => updateQty(line.productId, 1)} className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50"><Plus className="h-3 w-3" /></button>
                    </div>
                    <p className="w-20 text-right text-sm font-semibold text-zinc-900">{fmtKES(line.price * line.quantity)}</p>
                    <button onClick={() => removeLine(line.productId)} className="text-zinc-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-4 text-sm">
                <div className="flex justify-between"><span className="text-zinc-500">Subtotal</span><span className="font-medium">{fmtKES(totals.subtotal)}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-zinc-500">Discount (KES)</span><input type="number" min={0} value={discount} onChange={e => setDiscount(num(e.target.value))} className="h-9 w-28 rounded-md border border-zinc-200 px-2 text-right text-sm" /></div>
                <div className="flex justify-between text-base font-bold text-zinc-900"><span>Total</span><span className="text-primary">{fmtKES(totals.total)}</span></div>
              </div>

              <div className="grid gap-3">
                <label className="text-xs font-medium text-zinc-700">Payment method
                  <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm">
                    <option value="CASH">Cash</option>
                    <option value="MPESA">M-Pesa</option>
                    <option value="CARD">Card</option>
                    <option value="MOBILE">Mobile</option>
                  </select>
                </label>
                {paymentMethod === 'CASH' && (
                  <label className="text-xs font-medium text-zinc-700">Cash tendered
                    <input type="number" min={0} value={cashTendered} onChange={e => setCashTendered(num(e.target.value))} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" />
                    <span className="mt-1 block text-[11px] text-zinc-500">Change: {fmtKES(changeDue)}</span>
                  </label>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button onClick={holdBill} disabled={busy || cart.length === 0} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Hold Bill</button>
                <button onClick={clearCart} disabled={busy || cart.length === 0} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Clear</button>
              </div>
              <button onClick={completeSale} disabled={busy || cart.length === 0} className="flex h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">{busy ? 'Processing...' : 'Complete Sale'}</button>
            </CardContent>
          </Card>

          {receipt && (
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4 flex-row items-center justify-between"><CardTitle>Receipt</CardTitle><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"><Printer className="h-3.5 w-3.5" /> Print</button></CardHeader>
              <CardContent className="p-4">
                <div id="print-root" className="space-y-2 text-sm">
                  <div className="text-center"><p className="font-bold">URBAN AUTO EXPRESS</p><p className="text-xs text-zinc-500">Lounge Receipt</p></div>
                  <div className="border-t border-dashed border-zinc-300 pt-2 text-xs text-zinc-600">
                    <p>Receipt: {String(receipt.id).slice(0, 8)}</p>
                    <p>Date: {receipt.createdAt}</p>
                    <p>Cashier: {receipt.cashier_name}</p>
                    <p>Payment: {receipt.payment_method}</p>
                  </div>
                  <div className="border-t border-dashed border-zinc-300 pt-2 space-y-1">
                    {receipt.items.map((l: CartLine) => (<div key={l.productId} className="flex justify-between text-xs"><span>{l.name} x{l.quantity}</span><span>{fmtKES(l.price * l.quantity)}</span></div>))}
                  </div>
                  <div className="border-t border-dashed border-zinc-300 pt-2 space-y-1 text-xs">
                    <div className="flex justify-between"><span>Subtotal</span><span>{fmtKES(cartTotal(receipt.items).subtotal)}</span></div>
                    <div className="flex justify-between"><span>Discount</span><span>{fmtKES(num(receipt.discount))}</span></div>
                    <div className="flex justify-between font-bold text-sm"><span>Total</span><span>{fmtKES(num(receipt.total))}</span></div>
                    {receipt.payment_method === 'CASH' && <><div className="flex justify-between"><span>Cash</span><span>{fmtKES(num(receipt.cash_tendered))}</span></div><div className="flex justify-between"><span>Change</span><span>{fmtKES(num(receipt.change_due))}</span></div></>}
                  </div>
                  <p className="pt-2 text-center text-[11px] text-zinc-500">Thank you for your business.</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {showHeld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-zinc-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <h3 className="font-semibold text-zinc-900">Held Lounge Bills</h3>
              <button onClick={() => setShowHeld(false)} className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100">Close</button>
            </div>
            <div className="max-h-[60vh] overflow-auto p-4">
              {heldBills.length === 0 ? <p className="py-8 text-center text-sm text-zinc-500">No held bills.</p> : (
                <div className="space-y-2">
                  {heldBills.map(b => (
                    <div key={b.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-100 p-3">
                      <div>
                        <p className="text-sm font-medium text-zinc-900">{String(b.id).slice(0, 8)} {b.customer_name ? `• ${b.customer_name}` : ''}</p>
                        <p className="text-[11px] text-zinc-500">{new Date(num(b.timestamp_ms)).toLocaleString('en-KE')} • {(b.items || []).length} items</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold">{fmtKES(num(b.total))}</span>
                        <button onClick={() => recallBill(b)} className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90">Recall</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
