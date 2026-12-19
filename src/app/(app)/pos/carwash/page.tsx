'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fmtKES, num } from '@/lib/utils';
import { cartTotal, makeId, type CartLine } from '@/lib/pos';
import { Search, Plus, Minus, Trash2, Printer } from 'lucide-react';

type Service = { id: string; name: string; category: string; price: number; commission: number | null; service_type?: string | null; unit?: string };
type Attendant = { id: string; display_name: string; role: string };

export default function CarwashPOS() {
  const supabase = getSupabaseBrowserClient();
  const [services, setServices] = useState<Service[]>([]);
  const [attendants, setAttendants] = useState<Attendant[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [q, setQ] = useState('');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [plate, setPlate] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [attendantId, setAttendantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<any>(null);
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
      // Try carwash_services table first; fallback to inventory CARWASH
      const [svcRes, invRes, attRes] = await Promise.all([
        supabase.from('carwash_services').select('id,name,category,price,commission,service_type').order('name'),
        supabase.from('inventory').select('id,name,category,price,commission,service_type,unit').eq('archived', false).eq('unit', 'CARWASH').order('name'),
        supabase.from('profiles').select('id,display_name,role').eq('role', 'ATTENDANT').order('display_name'),
      ]);
      if (!mounted) return;
      const svc = (svcRes.data && svcRes.data.length > 0) ? svcRes.data : (invRes.data || []);
      setServices((svc || []).map((s: any) => ({ id: s.id, name: s.name, category: s.category || 'Car Wash', price: num(s.price), commission: s.commission != null ? num(s.commission) : null, service_type: s.service_type, unit: s.unit })));
      setAttendants((attRes.data || []) as any);
      if (svcRes.error && invRes.error) setMsg({ type: 'err', text: invRes.error.message });
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, [supabase]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return services.filter(s => !term || `${s.name} ${s.category}`.toLowerCase().includes(term));
  }, [services, q]);

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;
  const selectedAttendant = attendants.find(a => a.id === attendantId);

  function addService(s: Service) {
    setCart(prev => {
      const found = prev.find(l => l.productId === s.id);
      if (found) return prev.map(l => l.productId === s.id ? { ...l, quantity: l.quantity + 1 } : l);
      return [...prev, { productId: s.id, name: s.name, price: num(s.price), quantity: 1, category: s.category || 'Car Wash', department: 'CARWASH', serviceType: s.service_type || 'vehicle', trackStock: false }];
    });
  }
  function updateQty(id: string, delta: number) { setCart(prev => prev.map(l => l.productId === id ? { ...l, quantity: l.quantity + delta } : l).filter(l => l.quantity > 0)); }
  function removeLine(id: string) { setCart(prev => prev.filter(l => l.productId !== id)); }
  function clear() { setCart([]); setDiscount(0); setCashTendered(0); setPlate(''); setVehicleMake(''); setVehicleModel(''); setVehicleColor(''); setMsg(null); }

  async function completeSale() {
    if (cart.length === 0 || busy) return;
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) { setMsg({ type: 'err', text: 'Cash tendered is less than total.' }); return; }
    setBusy(true); setMsg(null);
    try {
      const now = Date.now();
      const orderId = makeId();
      const payload: any = {
        id: orderId,
        type: 'CARWASH',
        job_type: 'VEHICLE',
        status: 'PAID',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        paid_at: now,
        created_at: new Date(now).toISOString(),
        updated_at_ms: now,
        cash_tendered: paymentMethod === 'CASH' ? num(cashTendered) : null,
        change_due: paymentMethod === 'CASH' ? changeDue : null,
        payment_status: 'PAID',
        plate_number: plate || null,
        vehicle_make: vehicleMake || null,
        vehicle_model: vehicleModel || null,
        vehicle_color: vehicleColor || null,
        attendant_id: attendantId || null,
        attendant_name: selectedAttendant?.display_name || null,
        department: 'CARWASH',
        items: cart.map((l) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category, department: 'CARWASH', serviceType: l.serviceType || 'vehicle', status: 'COMMITTED' })),
      };
      const { error } = await supabase.from('orders').insert(payload);
      if (error) throw error;

      // Create carwash job record for operational tracking (matches existing schema)
      for (const line of cart) {
        const service = services.find(s => s.id === line.productId);
        const commissionAmount = service?.commission != null ? num(service.commission) * num(line.quantity) : 0;
        await supabase.from('carwash_jobs').insert({
          id: makeId(),
          order_id: orderId,
          job_type: 'VEHICLE',
          plate_number: plate || 'N/A',
          vehicle_make: vehicleMake || null,
          vehicle_model: vehicleModel || null,
          vehicle_color: vehicleColor || null,
          service: line.name,
          status: 'QUEUED',
          attendant_id: attendantId || 'Unassigned',
          attendant_name: selectedAttendant?.display_name || 'Unassigned',
          price: num(line.price) * num(line.quantity),
          commission: commissionAmount,
          timestamp: now,
          created_at: new Date(now).toISOString(),
          updated_at: new Date(now).toISOString(),
        });
      }

      setReceipt({ id: orderId, ...payload, items: cart, createdAt: new Date(now).toLocaleString('en-KE'), attendant: selectedAttendant?.display_name || 'Unassigned' });
      setMsg({ type: 'ok', text: `Car wash sale completed. Receipt ${orderId.slice(0, 8)}.` });
      setCart([]); setDiscount(0); setCashTendered(0);
    } catch (e: any) { setMsg({ type: 'err', text: e?.message || 'Failed to complete sale.' }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Operations</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Car Wash POS</h1>
        <p className="mt-1 text-sm text-zinc-500">Record car wash services using live Supabase services, staff, and orders.</p>
      </div>
      {msg && <div className={`rounded-md border px-4 py-3 text-sm ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>{msg.text}</div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader className="gap-4 border-b border-zinc-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Services</CardTitle>
              <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search services..." className="h-10 w-64 rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" /></div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? <p className="py-10 text-center text-sm text-zinc-500">Loading services...</p> : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map(s => (
                  <button key={s.id} onClick={() => addService(s)} className="rounded-xl border border-zinc-200 bg-white p-4 text-left transition hover:border-primary/40 hover:shadow-sm">
                    <p className="font-medium text-zinc-900">{s.name}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{s.category}{s.service_type ? ` • ${s.service_type}` : ''}</p>
                    <p className="mt-3 text-sm font-semibold text-primary">{fmtKES(num(s.price))}</p>
                  </button>
                ))}
                {filtered.length === 0 && <p className="col-span-full py-10 text-center text-sm text-zinc-500">No services found.</p>}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="border-b border-zinc-100 pb-4"><CardTitle>Job & Bill</CardTitle></CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-zinc-700">Plate number<input value={plate} onChange={e => setPlate(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" placeholder="KAA 123A" /></label>
                <label className="text-xs font-medium text-zinc-700">Attendant<select value={attendantId} onChange={e => setAttendantId(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm"><option value="">Unassigned</option>{attendants.map(a => <option key={a.id} value={a.id}>{a.display_name}</option>)}</select></label>
                <label className="text-xs font-medium text-zinc-700">Vehicle make<input value={vehicleMake} onChange={e => setVehicleMake(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" /></label>
                <label className="text-xs font-medium text-zinc-700">Vehicle model<input value={vehicleModel} onChange={e => setVehicleModel(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" /></label>
                <label className="text-xs font-medium text-zinc-700 col-span-2">Color<input value={vehicleColor} onChange={e => setVehicleColor(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" /></label>
              </div>

              <div className="space-y-3 max-h-[260px] overflow-auto pr-1">
                {cart.length === 0 ? <p className="py-6 text-center text-sm text-zinc-500">No services added.</p> : cart.map(line => (
                  <div key={line.productId} className="flex items-center gap-3 rounded-lg border border-zinc-100 p-3">
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-zinc-900">{line.name}</p><p className="text-[11px] text-zinc-500">{fmtKES(line.price)}</p></div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(line.productId, -1)} className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200"><Minus className="h-3 w-3" /></button>
                      <span className="w-7 text-center text-sm font-medium">{line.quantity}</span>
                      <button onClick={() => updateQty(line.productId, 1)} className="flex h-7 w-7 items-center justify-center rounded border border-zinc-200"><Plus className="h-3 w-3" /></button>
                    </div>
                    <p className="w-20 text-right text-sm font-semibold">{fmtKES(line.price * line.quantity)}</p>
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
                <label className="text-xs font-medium text-zinc-700">Payment method<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm"><option value="CASH">Cash</option><option value="MPESA">M-Pesa</option><option value="CARD">Card</option><option value="MOBILE">Mobile</option></select></label>
                {paymentMethod === 'CASH' && <label className="text-xs font-medium text-zinc-700">Cash tendered<input type="number" min={0} value={cashTendered} onChange={e => setCashTendered(num(e.target.value))} className="mt-1 h-10 w-full rounded-md border border-zinc-200 px-3 text-sm" /><span className="mt-1 block text-[11px] text-zinc-500">Change: {fmtKES(changeDue)}</span></label>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={clear} disabled={busy} className="h-10 rounded-md border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Clear</button>
                <button onClick={completeSale} disabled={busy || cart.length === 0} className="h-10 rounded-md bg-primary px-3 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">{busy ? 'Processing...' : 'Complete Sale'}</button>
              </div>
            </CardContent>
          </Card>

          {receipt && (
            <Card>
              <CardHeader className="border-b border-zinc-100 pb-4 flex-row items-center justify-between"><CardTitle>Receipt</CardTitle><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"><Printer className="h-3.5 w-3.5" /> Print</button></CardHeader>
              <CardContent className="p-4"><div id="print-root" className="space-y-2 text-sm">
                <div className="text-center"><p className="font-bold">URBAN AUTO EXPRESS</p><p className="text-xs text-zinc-500">Car Wash Receipt</p></div>
                <div className="border-t border-dashed border-zinc-300 pt-2 text-xs text-zinc-600">
                  <p>Receipt: {String(receipt.id).slice(0, 8)}</p><p>Date: {receipt.createdAt}</p><p>Cashier: {receipt.cashier_name}</p>
                  <p>Attendant: {receipt.attendant}</p><p>Plate: {receipt.plate_number || '—'}</p>
                  <p>Vehicle: {[receipt.vehicle_make, receipt.vehicle_model, receipt.vehicle_color].filter(Boolean).join(' ') || '—'}</p>
                </div>
                <div className="border-t border-dashed border-zinc-300 pt-2 space-y-1">{receipt.items.map((l: CartLine) => (<div key={l.productId} className="flex justify-between text-xs"><span>{l.name} x{l.quantity}</span><span>{fmtKES(l.price * l.quantity)}</span></div>))}</div>
                <div className="border-t border-dashed border-zinc-300 pt-2 space-y-1 text-xs">
                  <div className="flex justify-between font-bold text-sm"><span>Total</span><span>{fmtKES(num(receipt.total))}</span></div>
                  {receipt.payment_method === 'CASH' && <><div className="flex justify-between"><span>Cash</span><span>{fmtKES(num(receipt.cash_tendered))}</span></div><div className="flex justify-between"><span>Change</span><span>{fmtKES(num(receipt.change_due))}</span></div></>}
                </div>
                <p className="pt-2 text-center text-[11px] text-zinc-500">Thank you for your business.</p>
              </div></CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
