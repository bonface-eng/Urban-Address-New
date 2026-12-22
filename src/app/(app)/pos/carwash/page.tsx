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
import { isMotorbikeService, makesFor, modelsFor, type VehicleKind } from '@/lib/vehicles';
import { calculateCarwashCommissions } from '@/lib/carwash-commission';
import { generateReceiptNumber } from '@/lib/business-config';
import type { ReceiptData } from '@/lib/receipt-utils';
import { loadReceiptHistory, markReceiptReprinted, saveReceiptToHistory } from '@/lib/receipt-history';
import { buildReceiptFromOrder } from '@/lib/receipt-builder';
import {
  evaluateClearHeldBill,
  findOpenHeldBillByPlate,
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
import { ReceiptDialog } from '@/components/pos/receipt-dialog';
import { ReceiptPreview } from '@/components/pos/receipt-preview';
import { PageHeader } from '@/components/ui/page-header';
import { Car, Clock, History, Printer, Search, X, Banknote, Smartphone, CreditCard } from 'lucide-react';

type Service = { id: string; name: string; category: string; price: number; commission: number | null; service_type?: string | null; unit?: string };
type Attendant = { id: string; display_name: string; role: string };
type Customer = { id: string; display_name: string | null; phone_number: string | null; email: string | null };
type HeldBill = { id: string; type?: string | null; status?: string | null; payment_status?: string | null; cashier_id?: string | null; total: number | null; timestamp_ms: number | null; created_at: string | null; items: unknown; plate_number: string | null; vehicle_make: string | null; vehicle_model: string | null; vehicle_color: string | null; attendant_name: string | null; attendant_id: string | null; discount: number | null; customer_name: string | null; customer_phone: string | null; job_type: string | null; payment_method: string | null };

type ServiceMode = 'VEHICLE' | 'CARPET';

const CATEGORY_CHIPS = ['ALL', 'WASH', 'INTERIOR', 'EXTERIOR & PROTECTION', 'RESTORATION', 'ENGINE', 'DETAILING'] as const;
type CategoryChip = (typeof CATEGORY_CHIPS)[number];

const COLOR_SWATCHES = [
  { name: 'White', value: '#F5F5F5', border: true },
  { name: 'Silver', value: '#D4D4D8', border: true },
  { name: 'Black', value: '#18181B', border: false },
  { name: 'Grey', value: '#71717A', border: false },
  { name: 'Blue', value: '#2563EB', border: false },
  { name: 'Red', value: '#DC2626', border: false },
  { name: 'Green', value: '#16A34A', border: false },
  { name: 'Gold', value: '#CA8A04', border: false },
];

function normalizeCategory(value: string): CategoryChip | 'OTHER' {
  const v = value.toLowerCase();
  if (v.includes('engine')) return 'ENGINE';
  if (v.includes('interior')) return 'INTERIOR';
  if (v.includes('exterior') || v.includes('protection')) return 'EXTERIOR & PROTECTION';
  if (v.includes('restor')) return 'RESTORATION';
  if (v.includes('detail')) return 'DETAILING';
  if (v.includes('wash')) return 'WASH';
  return 'OTHER';
}

function isCarpetService(s: Service): boolean {
  const hay = `${s.service_type || ''} ${s.category || ''} ${s.name || ''}`.toLowerCase();
  return hay.includes('carpet');
}

export default function CarwashPOS() {
  const supabase = getSupabaseBrowserClient();
  const livePerms = useLivePermissions();
  const [services, setServices] = useState<Service[]>([]);
  const [attendants, setAttendants] = useState<Attendant[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [mode, setMode] = useState<ServiceMode>('VEHICLE');
  const [vehicleKind, setVehicleKind] = useState<VehicleKind>('CAR');
  const [plate, setPlate] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehicleSize, setVehicleSize] = useState<'STD' | 'SUV'>('STD');
  const [attendantId, setAttendantId] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [holdBusy, setHoldBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);
  const [receiptHistory, setReceiptHistory] = useState<ReceiptData[]>([]);
  const [historyPeriod, setHistoryPeriod] = useState<PeriodFilter>('ALL_TIME');
  const [showReprint, setShowReprint] = useState(false);
  const saleInFlightRef = useRef(false);
  const holdInFlightRef = useRef(false);
  const removedHeldRef = useRef<Map<string, HeldBill>>(new Map());
  const [userId, setUserId] = useState<string | null>(null);
  const [cashierName, setCashierName] = useState<string>('Staff');
  const [activeCategory, setActiveCategory] = useState<CategoryChip>('ALL');
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [heldLoading, setHeldLoading] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [heldSearch, setHeldSearch] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<{ id: string; label: string; total: number } | null>(null);
  const [dupPrompt, setDupPrompt] = useState<HeldBill | null>(null);

  const refreshCatalog = useCallback(async () => {
    const [svcRes, invRes, attRes] = await Promise.all([
      supabase.from('carwash_services').select('id,name,category,price,commission,service_type').order('name'),
      supabase.from('inventory').select('id,name,category,price,commission,service_type,unit').eq('archived', false).eq('unit', 'CARWASH').order('name'),
      supabase.from('profiles').select('id,display_name,role').eq('role', 'ATTENDANT').order('display_name'),
    ]);
    const svc = (svcRes.data && svcRes.data.length > 0) ? svcRes.data : (invRes.data || []);
    setServices((svc || []).map((s: any) => ({
      id: s.id,
      name: s.name,
      category: s.category || 'Car Wash',
      price: num(s.price),
      commission: s.commission != null ? num(s.commission) : null,
      service_type: s.service_type,
      unit: s.unit,
    })));
    setAttendants((attRes.data || []) as Attendant[]);
    if (svcRes.error && invRes.error) {
      setMsg({ type: 'err', text: friendlyError(invRes.error, "We couldn't load car wash services right now. Please refresh.", 'CARWASH_SERVICES_LOAD') });
    }
  }, [supabase]);

  const fetchHeldBills = useCallback(async (openModal = false) => {
    setHeldLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('id,type,status,payment_status,cashier_id,total,timestamp_ms,created_at,items,plate_number,vehicle_make,vehicle_model,vehicle_color,attendant_name,attendant_id,discount,customer_name,customer_phone,job_type,payment_method')
        .eq('status', 'PENDING')
        .eq('type', 'CARWASH')
        .order('timestamp_ms', { ascending: false })
        .limit(100);
      if (error) {
        if (openModal) {
          setMsg({ type: 'err', text: friendlyError(error, "We couldn't load saved bills right now.", 'CARWASH_HELD_LOAD') });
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
    const local = loadReceiptHistory('CARWASH');
    if (local.length === 0) return;
    const ids = local.map((r) => String(r.id || '')).filter(Boolean);
    if (ids.length === 0) return;
    const { data, error } = await supabase.from('orders').select('id').in('id', ids);
    if (error || !data) return;
    const alive = new Set((data as Array<{ id: string }>).map((r) => String(r.id)));
    const reconciled = reconcileReceiptHistoryWithServerIds(local, alive);
    if (reconciled.length !== local.length) {
      setReceiptHistory(reconciled);
    }
  }, [supabase]);

  useEffect(() => {
    let mounted = true;
    setReceiptHistory(loadReceiptHistory('CARWASH'));
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (profile?.display_name) setCashierName(profile.display_name);
      }
      if (!mounted) return;
      await Promise.all([refreshCatalog(), fetchHeldBills(false), reconcileHistory()]);
      if (mounted) setLoading(false);
    })();
    return () => { mounted = false; };
  }, [supabase, refreshCatalog, fetchHeldBills, reconcileHistory]);

  useRealtimeTable({ table: 'carwash_services', onChange: refreshCatalog, onRefetch: refreshCatalog });
  useRealtimeTable({ table: 'inventory', filter: 'unit=eq.CARWASH', onChange: refreshCatalog, onRefetch: refreshCatalog });
  useRealtimeTable<HeldBill>({
    table: 'orders',
    filter: 'type=eq.CARWASH',
    onChange: (payload) => {
      setHeldBills((prev) => mergeHeldBillEvent(prev, payload, 'CARWASH'));
    },
    onRefetch: () => void fetchHeldBills(false),
  });

  // Customer lookup (best-effort; falls back to free text)
  useEffect(() => {
    const q = customerQuery.trim();
    if (q.length < 2) { setCustomerResults([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id,display_name,phone_number,email')
        .or(`display_name.ilike.%${q}%,phone_number.ilike.%${q}%`)
        .limit(8);
      if (!cancelled) setCustomerResults((data || []) as Customer[]);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [customerQuery, supabase]);

  const modeServices = useMemo(() => {
    return services.filter(s => (mode === 'CARPET' ? isCarpetService(s) : !isCarpetService(s)));
  }, [services, mode]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: modeServices.length };
    for (const chip of CATEGORY_CHIPS) counts[chip] = 0;
    counts.ALL = modeServices.length;
    for (const s of modeServices) {
      const chip = normalizeCategory(s.category || s.name || '');
      if (chip !== 'OTHER') counts[chip] = (counts[chip] || 0) + 1;
    }
    return counts as Record<CategoryChip, number>;
  }, [modeServices]);

  const filteredServices = useMemo(() => {
    const term = serviceSearch.trim().toLowerCase();
    return modeServices.filter(s => {
      if (mode === 'VEHICLE' && vehicleKind === 'MOTORBIKE' && activeCategory === 'ALL' && !term) {
        return isMotorbikeService(s);
      }
      if (activeCategory !== 'ALL') {
        const chip = normalizeCategory(s.category || s.name || '');
        if (chip !== activeCategory) return false;
      }
      if (term) {
        const hay = `${s.name} ${s.category} ${s.service_type || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [modeServices, serviceSearch, activeCategory, mode, vehicleKind]);

  const hasMotorbikeServiceRecord = useMemo(
    () => modeServices.some((s) => isMotorbikeService(s)),
    [modeServices],
  );

  const totals = useMemo(() => cartTotal(cart, discount), [cart, discount]);
  const changeDue = paymentMethod === 'CASH' ? Math.max(0, num(cashTendered) - totals.total) : 0;
  const selectedAttendant = attendants.find(a => a.id === attendantId);
  const plateValue = plate.trim().toUpperCase();
  const plateValid = plateValue.length >= 3;
  const makeOptions = useMemo(() => makesFor(vehicleKind), [vehicleKind]);
  const modelOptions = useMemo(() => (vehicleMake ? modelsFor(vehicleKind, vehicleMake) : []), [vehicleKind, vehicleMake]);
  const effectiveModel = vehicleMake === 'Other' ? customModel.trim() : vehicleModel;
  const colorLabel = vehicleColor ? (vehicleSize ? `${vehicleColor} · ${vehicleSize}` : vehicleColor) : (vehicleSize !== 'STD' ? vehicleSize : '');

  function onMakeChange(make: string) {
    setVehicleMake(make);
    setVehicleModel('');
    setCustomModel('');
  }

  function addService(s: Service) {
    setCart(prev => {
      const found = prev.find(l => l.productId === s.id);
      if (found) return prev.map(l => l.productId === s.id ? { ...l, quantity: l.quantity + 1 } : l);
      return [...prev, { productId: s.id, name: s.name, price: num(s.price), quantity: 1, category: s.category || 'Car Wash', department: 'CARWASH', serviceType: s.service_type || (mode === 'CARPET' ? 'carpet' : 'vehicle'), trackStock: false }];
    });
  }
  function updateQty(id: string, delta: number) { setCart(prev => prev.map(l => l.productId === id ? { ...l, quantity: l.quantity + delta } : l).filter(l => l.quantity > 0)); }
  function removeLine(id: string) { setCart(prev => prev.filter(l => l.productId !== id)); }
  function undoRemove(line: CartLine, index: number) { setCart(prev => { const next = [...prev]; next.splice(Math.min(index, next.length), 0, line); return next; }); }
  function clearCart() { setCart([]); setDiscount(0); setCashTendered(0); setEditingOrderId(null); setDupPrompt(null); setMsg(null); }
  function resetForm() { setPlate(''); setVehicleMake(''); setVehicleModel(''); setCustomModel(''); setVehicleColor(''); setVehicleSize('STD'); setAttendantId(''); setCustomerQuery(''); setCustomerName(''); setCustomerPhone(''); setCustomerResults([]); }

  function selectCustomer(c: Customer) {
    const name = c.display_name || c.phone_number || c.email || '';
    setCustomerName(name);
    setCustomerPhone(c.phone_number || '');
    setCustomerQuery(name);
    setCustomerResults([]);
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
          body: JSON.stringify({ orderId, reason: 'Cleared from Car Wash POS' }),
        });
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !body.ok) {
          return { ok: false, error: body.error || MESSAGES.heldBillClearFailed };
        }
        removedHeldRef.current.delete(orderId);
        if (editingOrderId === orderId) setEditingOrderId(null);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: friendlyError(err, MESSAGES.heldBillClearFailed, 'CARWASH_CLEAR_HELD') };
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
      name: String(it.name || 'Service'),
      price: num(it.price),
      quantity: Math.max(1, num(it.quantity, 1)),
      category: String(it.category || 'Car Wash'),
      department: 'CARWASH',
      serviceType: it.serviceType || 'vehicle',
      trackStock: false,
    })));
    setDiscount(num(order.discount));
    setPlate(String(order.plate_number || ''));
    // best-effort make/model restore
    const restoredMake = String(order.vehicle_make || '');
    const isBikeOrder =
      restoredMake.toUpperCase() === 'MOTORBIKE' ||
      items.some((it: any) => isMotorbikeService({ name: it.name, category: it.category }));
    setVehicleKind(isBikeOrder ? 'MOTORBIKE' : 'CAR');
    setVehicleMake(restoredMake);
    setVehicleModel(order.vehicle_model || '');
    setCustomModel('');
    // parse color/size from stored color label
    const vc = String(order.vehicle_color || '');
    if (vc.includes('·')) {
      const [c, s] = vc.split('·').map(x => x.trim());
      setVehicleColor(c || '');
      if (s === 'SUV' || s === 'STD') setVehicleSize(s);
    } else {
      setVehicleColor(vc);
    }
    setAttendantId(order.attendant_id || '');
    setCustomerName(order.customer_name || '');
    setCustomerPhone(order.customer_phone || '');
    setCustomerQuery(order.customer_name || order.customer_phone || '');
    setPaymentMethod(order.payment_method || 'CASH');
    if (order.job_type === 'CARPET') setMode('CARPET'); else setMode('VEHICLE');
    setEditingOrderId(order.id);
    setShowHeld(false);
    setMsg({ type: 'ok', text: `Recalled car wash bill ${String(order.id).slice(0, 8)}. Completing checkout will update this held order.` });
  }

  async function performHoldBill(targetOrderId: string | null) {
    if (cart.length === 0 || busy || holdBusy || holdInFlightRef.current) return;
    if (!plateValid) { setMsg({ type: 'err', text: 'Enter the vehicle plate number before holding this bill.' }); return; }
    holdInFlightRef.current = true;
    setHoldBusy(true); setMsg(null); setDupPrompt(null);
    try {
      const now = Date.now();
      const payload: any = {
        type: 'CARWASH',
        job_type: mode,
        status: 'PENDING',
        total: totals.total,
        discount: totals.discount,
        payment_method: paymentMethod,
        payment_ref: paymentRef.trim() || null,
        cashier_id: userId,
        cashier_name: cashierName,
        timestamp_ms: now,
        updated_at_ms: now,
        plate_number: plateValue,
        vehicle_make: vehicleKind === 'MOTORBIKE' ? (vehicleMake || 'MOTORBIKE') : (vehicleMake || null),
        vehicle_model: effectiveModel || null,
        vehicle_color: colorLabel || null,
        attendant_id: attendantId || null,
        attendant_name: selectedAttendant?.display_name || null,
        department: 'CARWASH',
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        items: cart.map((l) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category, department: 'CARWASH', serviceType: l.serviceType || (mode === 'CARPET' ? 'carpet' : 'vehicle'), status: 'DRAFT' })),
      };
      let savedId = targetOrderId;
      if (targetOrderId) {
        const { data: updated, error } = await supabase
          .from('orders')
          .update(payload)
          .eq('id', targetOrderId)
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
        console.warn('[CARWASH_PROVISIONAL_RECEIPT]', rErr);
      }
      setMsg({ type: 'ok', text: targetOrderId ? MESSAGES.billUpdated : MESSAGES.billHeld });
      setEditingOrderId(null);
      clearCart();
      resetForm();
      void fetchHeldBills(false);
    } catch (e: any) {
      setMsg({ type: 'err', text: friendlyError(e, "We couldn't save this bill. Please try again.", 'CARWASH_HOLD') });
    } finally {
      holdInFlightRef.current = false;
      setHoldBusy(false);
    }
  }

  async function holdBill() {
    if (cart.length === 0 || busy || holdBusy || holdInFlightRef.current) return;
    if (!plateValid) { setMsg({ type: 'err', text: 'Enter the vehicle plate number before holding this bill.' }); return; }
    // If starting a fresh hold (not editing an existing one), guard against accidental duplicate holds for the same plate.
    if (!editingOrderId) {
      const existing = findOpenHeldBillByPlate(heldBills, plateValue);
      if (existing) {
        setDupPrompt(existing);
        return;
      }
    }
    await performHoldBill(editingOrderId);
  }

  async function completeSale() {
    if (cart.length === 0 || busy || holdBusy || saleInFlightRef.current) return;
    if (!plateValid) { setMsg({ type: 'err', text: 'Enter the vehicle plate number to enable checkout.' }); return; }
    if (paymentMethod === 'CASH' && num(cashTendered) < totals.total) { setMsg({ type: 'err', text: 'Cash tendered is less than total.' }); return; }
    if (paymentMethod === 'MPESA' && !paymentRef.trim()) { setMsg({ type: 'err', text: 'Enter the M-Pesa transaction reference.' }); return; }
    saleInFlightRef.current = true;
    setBusy(true); setMsg(null);
    try {
      const now = Date.now();
      const orderPayload: any = {
        type: 'CARWASH',
        job_type: mode,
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
        plate_number: plateValue,
        vehicle_make: vehicleKind === 'MOTORBIKE' ? (vehicleMake || 'MOTORBIKE') : (vehicleMake || null),
        vehicle_model: effectiveModel || null,
        vehicle_color: colorLabel || null,
        attendant_id: attendantId || null,
        attendant_name: selectedAttendant?.display_name || null,
        department: 'CARWASH',
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        items: cart.map((l) => ({ productId: l.productId, name: l.name, price: l.price, quantity: l.quantity, category: l.category, department: 'CARWASH', serviceType: l.serviceType || (mode === 'CARPET' ? 'carpet' : 'vehicle'), status: 'COMMITTED' })),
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

      // Create carwash job records with exact proportional commission snapshot matching the configured service rate.
      const commCalc = calculateCarwashCommissions(
        cart.map((l) => {
          const svc = services.find((s) => s.id === l.productId);
          return {
            lineItemId: l.productId,
            serviceName: l.name,
            price: num(l.price),
            quantity: num(l.quantity, 1),
            ratePercent: svc?.commission != null ? num(svc.commission) : 0,
          };
        }),
        totals.total,
      );
      for (let i = 0; i < cart.length; i += 1) {
        const line = cart[i];
        const commissionAmount = commCalc.lines[i]?.commissionAmount ?? 0;
        const resolvedMake = vehicleKind === 'MOTORBIKE' ? (vehicleMake || 'MOTORBIKE') : (vehicleMake || null);
        const { error: jobErr } = await supabase.from('carwash_jobs').insert({
          id: makeId(),
          order_id: orderId,
          job_type: mode,
          plate_number: plateValue || 'N/A',
          vehicle_make: resolvedMake,
          vehicle_model: effectiveModel || null,
          vehicle_color: colorLabel || null,
          service: line.name,
          status: 'QUEUED',
          attendant_id: attendantId || 'Unassigned',
          attendant_name: selectedAttendant?.display_name || 'Unassigned',
          price: num(line.price) * num(line.quantity),
          commission: commissionAmount,
          timestamp_ms: now,
          created_at: new Date(now).toISOString(),
          updated_at: new Date(now).toISOString(),
        });
        if (jobErr) throw jobErr;
      }

      try {
        const receiptNumber = generateReceiptNumber('CARWASH', orderId);
        const nextReceipt: ReceiptData = {
          id: String(orderId),
          receiptNumber,
          type: 'CARWASH',
          jobType: mode,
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
          attendantName: selectedAttendant?.display_name || 'Unassigned',
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          plateNumber: plateValue,
          vehicleMake: vehicleKind === 'MOTORBIKE' ? (vehicleMake || 'MOTORBIKE') : (vehicleMake || null),
          vehicleModel: effectiveModel || null,
          vehicleColor: colorLabel || null,
          timestamp: now,
          isReprint: false,
        };
        setReceipt(nextReceipt);
        setReceiptHistory(saveReceiptToHistory('CARWASH', nextReceipt));
        setReceiptDialogOpen(true);
        setMsg({ type: 'ok', text: `${MESSAGES.saleCompleted} Receipt ${receiptNumber}.` });
      } catch (rErr) {
        console.warn('[CARWASH_RECEIPT_ERROR]', rErr);
        setMsg({ type: 'ok', text: "Sale completed. We couldn't show the receipt right now. You can open it from Sales history." });
      }
      setCart([]); setDiscount(0); setCashTendered(0); setPaymentRef(''); setEditingOrderId(null);
      resetForm();
    } catch (e: any) {
      setMsg({ type: 'err', text: friendlyError(e, "We couldn't complete this sale. Please try again.", 'CARWASH_CHECKOUT') });
    } finally {
      saleInFlightRef.current = false;
      setBusy(false);
    }
  }

  function handleReprint(entry: ReceiptData) {
    const key = entry.receiptNumber || entry.id;
    setReceiptHistory(markReceiptReprinted('CARWASH', key));
    setReceipt({ ...entry, isReprint: true });
    setReceiptDialogOpen(true);
    setShowReprint(false);
    setMsg({ type: 'ok', text: MESSAGES.receiptReprint });
  }

  const visibleHeld = useMemo(() => {
    const term = heldSearch.trim().toLowerCase();
    if (!term) return heldBills;
    return heldBills.filter(b => `${b.plate_number || ''} ${b.attendant_name || ''} ${b.id}`.toLowerCase().includes(term));
  }, [heldBills, heldSearch]);

  const liveHeldItems = useMemo<LiveHeldBillItem[]>(() => {
    return heldBills.map((b) => {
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
          type: b.type || 'CARWASH',
          status: b.status || 'PENDING',
          payment_status: b.payment_status,
          cashier_id: b.cashier_id,
        },
      );
      return {
        id: b.id,
        label: b.plate_number || String(b.id).slice(0, 8),
        sublabel: b.attendant_name || 'Unassigned',
        total: num(b.total),
        itemsCount: Array.isArray(b.items) ? b.items.length : 0,
        timestampMs: b.timestamp_ms,
        createdAt: b.created_at,
        canClear: dec.allowed,
        clearDisabledReason: dec.allowed ? undefined : MESSAGES.heldBillClearDenied,
      };
    });
  }, [heldBills, livePerms, userId]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations · Car Wash"
        title="Carwash POS Entry"
        description="Capture vehicle details, assign attendants, record M-Pesa references, and print 58mm/80mm thermal receipts."
        icon={Car}
        dark
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowReprint(true)} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-3.5 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]">
              <History className="h-4 w-4 text-[#FF6A00]" /> Reprint ({receiptHistory.length})
            </button>
            <button type="button" onClick={loadHeld} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]">
              <Clock className="h-4 w-4" /> Recall Bill
            </button>
            <div className="inline-flex rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] p-1">
              {(['VEHICLE', 'CARPET'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => { setMode(v); setActiveCategory('ALL'); }}
                  className={`min-h-[34px] rounded-lg px-3.5 text-[11px] font-bold uppercase tracking-wider transition ${mode === v ? 'bg-[#FF6A00] text-white shadow-sm' : 'text-zinc-600 hover:text-[#C2410C]'}`}
                >
                  {v === 'VEHICLE' ? 'Vehicle' : 'Carpet'}
                </button>
              ))}
            </div>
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

      {dupPrompt && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">
          <span>
            An open held bill for <strong>{dupPrompt.plate_number || plateValue}</strong> ({fmtKES(num(dupPrompt.total))}) already exists. Update it or create a new one?
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void performHoldBill(dupPrompt.id)}
              className="min-h-[44px] rounded-xl bg-[#FF6A00] px-4 text-xs font-bold text-white hover:bg-[#EA580C]"
            >
              Update existing
            </button>
            <button
              type="button"
              onClick={() => void performHoldBill(null)}
              className="min-h-[44px] rounded-xl border border-[#FED7AA] bg-white px-4 text-xs font-bold text-[#C2410C] hover:bg-[#FFEDD5]"
            >
              Create new
            </button>
            <button
              type="button"
              onClick={() => setDupPrompt(null)}
              className="min-h-[44px] rounded-xl px-3 text-xs font-semibold text-zinc-600 hover:bg-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] 3xl:grid-cols-[minmax(0,1fr)_420px_340px]">
        <div className="space-y-5 min-w-0">
          {/* Vehicle type */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Vehicle Type</p>
                <p className="mt-1 text-sm text-zinc-500">Select the service type before checkout.</p>
              </div>
              <div className="inline-flex rounded-full bg-zinc-100 p-1">
                {(['CAR', 'MOTORBIKE'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { setVehicleKind(k); setVehicleMake(''); setVehicleModel(''); setCustomModel(''); }}
                    className={`min-h-[44px] rounded-full px-5 text-xs font-bold uppercase tracking-[0.08em] transition ${vehicleKind === k ? 'bg-[#FF6A00] text-white shadow-sm' : 'text-zinc-600 hover:text-[#C2410C]'}`}
                  >
                    {k === 'CAR' ? 'Car' : 'Motorbike'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Vehicle details */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Plate Number <span className="text-red-500">*</span></span>
                <input
                  value={plate}
                  onChange={e => setPlate(e.target.value.toUpperCase())}
                  inputMode="text"
                  autoCapitalize="characters"
                  placeholder="KDA 123X"
                  className={`mt-2 h-12 w-full rounded-xl border px-3 text-sm font-medium uppercase tracking-[0.04em] text-zinc-900 outline-none focus:ring-2 focus:ring-primary/20 ${plate.trim() ? 'border-zinc-200 focus:border-primary' : 'border-amber-300 bg-amber-50/40 focus:border-primary'}`}
                />
                <span className="mt-2 block text-[11px] leading-5 text-zinc-500">Enter the vehicle plate to enable checkout. Example: KDA 123X.</span>
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Vehicle Make</span>
                <select
                  value={vehicleMake}
                  onChange={e => onMakeChange(e.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Select make</option>
                  {makeOptions.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Vehicle Model</span>
                {vehicleMake === 'Other' ? (
                  <input
                    value={customModel}
                    onChange={e => setCustomModel(e.target.value)}
                    placeholder="Enter model"
                    className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                ) : (
                  <select
                    value={vehicleModel}
                    onChange={e => setVehicleModel(e.target.value)}
                    disabled={!vehicleMake}
                    className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400"
                  >
                    <option value="">{vehicleMake ? 'Select model' : 'Select make first'}</option>
                    {modelOptions.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                )}
                {!vehicleMake && <span className="mt-2 block text-[11px] text-zinc-400">Model is available after selecting a make.</span>}
              </label>

              <div className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Vehicle Colour & Size</span>
                <div className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50/50 p-3">
                  <div className="flex flex-wrap gap-2">
                    {COLOR_SWATCHES.map(c => (
                      <button
                        key={c.name}
                        type="button"
                        title={c.name}
                        aria-label={`Select ${c.name} colour`}
                        aria-pressed={vehicleColor === c.name}
                        onClick={() => setVehicleColor(prev => prev === c.name ? '' : c.name)}
                        className={`h-8 w-8 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${c.border ? 'border border-zinc-300' : ''} ${vehicleColor === c.name ? 'ring-2 ring-[#F97316] ring-offset-2' : 'hover:scale-105'}`}
                        style={{ backgroundColor: c.value }}
                      />
                    ))}
                    <input
                      value={COLOR_SWATCHES.some(c => c.name === vehicleColor) ? '' : vehicleColor}
                      onChange={e => setVehicleColor(e.target.value)}
                      placeholder="Other"
                      aria-label="Custom vehicle colour"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div className="mt-3 inline-flex rounded-full bg-white p-1 border border-zinc-200">
                    {(['STD', 'SUV'] as const).map(size => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setVehicleSize(size)}
                        className={`min-h-[36px] rounded-full px-4 text-[11px] font-bold tracking-[0.06em] transition ${vehicleSize === size ? 'bg-[#FF6A00] text-white shadow-sm' : 'text-zinc-600 hover:text-[#C2410C]'}`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Assignment / search */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="grid gap-4 lg:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Attendant</span>
                <select value={attendantId} onChange={e => setAttendantId(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20">
                  <option value="">Unassigned</option>
                  {attendants.map(a => <option key={a.id} value={a.id}>{a.display_name}</option>)}
                </select>
              </label>

              <div className="block relative">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Customer (Member Name / Phone)</span>
                <input
                  value={customerQuery}
                  onChange={e => { setCustomerQuery(e.target.value); setCustomerName(e.target.value); if (!e.target.value) setCustomerPhone(''); }}
                  placeholder="Search member name or phone"
                  className="mt-2 h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                {customerResults.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full rounded-xl border border-zinc-200 bg-white shadow-lg">
                    {customerResults.map(c => (
                      <button key={c.id} type="button" onClick={() => selectCustomer(c)} className="flex w-full items-start justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-zinc-50 first:rounded-t-xl last:rounded-b-xl">
                        <span className="font-medium text-zinc-900">{c.display_name || 'Unnamed'}</span>
                        <span className="text-xs text-zinc-500">{c.phone_number || c.email || ''}</span>
                      </button>
                    ))}
                  </div>
                )}
                {customerName && customerName !== customerQuery && <p className="mt-1 text-[11px] text-zinc-500">Selected: {customerName}{customerPhone ? ` (${customerPhone})` : ''}</p>}
              </div>

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">Search Services</span>
                <div className="relative mt-2">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input value={serviceSearch} onChange={e => setServiceSearch(e.target.value)} placeholder="Search services..." className="h-12 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                </div>
              </label>
            </div>
          </div>

          {/* Category chips + services */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Service Catalogue</p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">Select Services</h2>
              </div>
              <span className="text-xs text-zinc-500">{filteredServices.length} shown</span>
            </div>

            <div className="mt-4 -mx-1 overflow-x-auto px-1 pb-1">
              <div className="flex min-w-max gap-2">
                {CATEGORY_CHIPS.map((chip) => {
                  const active = activeCategory === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setActiveCategory(chip)}
                      className={`min-h-[44px] rounded-full px-4 text-[11px] font-bold uppercase tracking-[0.06em] transition ${active ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'}`}
                    >
                      {chip} <span className={active ? 'text-zinc-300' : 'text-zinc-400'}>({categoryCounts[chip] || 0})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              {mode === 'VEHICLE' && vehicleKind === 'MOTORBIKE' && (
                <div className="mb-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2.5 text-xs text-[#C2410C]">
                  {hasMotorbikeServiceRecord
                    ? 'Showing motorbike service options. Switch to Car or pick a category to view all services.'
                    : 'No motorbike service record is configured yet. Run the approved recovery script to add the standard MOTORBIKE service, or choose another service from the list.'}
                </div>
              )}
              {loading ? (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                  {[...Array(6)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl border border-zinc-100 bg-zinc-50" />)}
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-zinc-700">No services found</p>
                  <p className="mt-1 text-xs text-zinc-500">Try a different category or search term.</p>
                </div>
              ) : (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
                  {filteredServices.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => addService(s)}
                      className="group rounded-xl border border-zinc-200 bg-white p-4 text-left transition hover:border-[#F97316]/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-zinc-900">{s.name}</p>
                        <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#c2410c]">{(s.category || 'Service').slice(0, 14)}</span>
                      </div>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.05em] text-zinc-400">{s.category}{s.service_type ? ` · ${s.service_type}` : ''}</p>
                      <p className="mt-4 text-base font-bold tabular-nums text-[#F97316]">{fmtKES(num(s.price))}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Cart */}
        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <CheckoutCart
            items={cart}
            total={totals.total}
            subtotal={totals.subtotal}
            discount={totals.discount}
            onQtyChange={updateQty}
            onRemove={removeLine}
            onUndoRemove={undoRemove}
            onClear={() => { clearCart(); }}
            onHold={holdBill}
            onCheckout={completeSale}
            holdLabel={editingOrderId ? 'Update Hold' : 'Hold'}
            checkoutLabel="Checkout"
            holdLoading={holdBusy}
            checkoutLoading={busy}
            checkoutDisabled={!plateValid}
            checkoutDisabledReason={!plateValid ? 'Enter the vehicle plate number to enable checkout.' : undefined}
            ariaLabel="Car wash checkout cart"
          >
            <div className="grid gap-3">
              <label className="text-xs font-medium text-zinc-700">Discount (KES)
                <input type="number" min={0} value={discount} onChange={e => setDiscount(num(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </label>
              <label className="text-xs font-medium text-zinc-700">Payment method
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
                <label className="text-xs font-medium text-zinc-700">M-Pesa Reference
                  <input value={paymentRef} onChange={e => setPaymentRef(e.target.value.toUpperCase())} placeholder="e.g. SKJ48X9P21" className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm uppercase outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                </label>
              )}
              {paymentMethod === 'CASH' && (
                <label className="text-xs font-medium text-zinc-700">Cash tendered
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

        {/* Live Held Bills Rail (shown simultaneously on >=1920px monitors) */}
        <div className="hidden 3xl:block 3xl:sticky 3xl:top-20 3xl:max-h-[calc(100dvh-6rem)]">
          <LiveHeldBillsRail
            title="Held Bills"
            bills={liveHeldItems}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Reprint car wash receipts">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Car Wash Receipt Reprint History</h3>
                <p className="text-xs text-zinc-500">Reprinting creates a duplicate copy only — no new job or transaction.</p>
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
                      <p className="font-mono text-xs font-bold text-zinc-900">{h.receiptNumber || h.id} {h.plateNumber ? `· ${h.plateNumber}` : ''}</p>
                      <p className="text-[11px] text-zinc-500">{h.timestamp ? new Date(h.timestamp).toLocaleString('en-KE') : '—'} · {h.paymentMethod} · {h.attendantName || 'Unassigned'}</p>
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

      {/* Recall modal */}
      {showHeld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-label="Recall held car wash bills">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
              <div>
                <h3 className="font-semibold text-zinc-900">Recall Car Wash Bill</h3>
                <p className="mt-0.5 text-xs text-zinc-500">Select a held bill to restore the cart and vehicle details.</p>
              </div>
              <button onClick={() => setShowHeld(false)} className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-zinc-500 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">Close</button>
            </div>
            <div className="border-b border-zinc-100 px-5 py-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input value={heldSearch} onChange={e => setHeldSearch(e.target.value)} placeholder="Search by plate number..." className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </div>
            </div>
            <div className="max-h-[60vh] overflow-auto p-4">
              {visibleHeld.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-zinc-700">No held car wash bills found</p>
                  <p className="mt-1 text-xs text-zinc-500">Held bills will appear here when you use Hold.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleHeld.map(b => {
                    const label = b.plate_number || String(b.id).slice(0, 8);
                    const decision = evaluateClearHeldBill(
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
                        type: b.type || 'CARWASH',
                        status: b.status || 'PENDING',
                        payment_status: b.payment_status,
                        cashier_id: b.cashier_id,
                      },
                    );
                    return (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900">{b.plate_number || 'No plate'} <span className="font-normal text-zinc-400">·</span> <span className="font-medium text-zinc-700">{String(b.id).slice(0, 8)}</span></p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {b.timestamp_ms ? new Date(num(b.timestamp_ms)).toLocaleString('en-KE') : (b.created_at ? new Date(b.created_at).toLocaleString('en-KE') : '—')}
                          {' · '}{(Array.isArray(b.items) ? b.items.length : 0)} items
                          {b.attendant_name ? ` · ${b.attendant_name}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold tabular-nums text-zinc-900">{fmtKES(num(b.total))}</span>
                        <button type="button" onClick={() => recallBill(b)} className="min-h-[44px] rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-white hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400">Recall</button>
                        <ClearHeldBillButton
                          label={label}
                          disabled={!decision.allowed}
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
          setCart([]);
          setDiscount(0);
          setCashTendered(0);
          setPaymentRef('');
          resetForm();
        }}
      />
      <DailyXReportButton />
    </div>
  );
}
