'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Store,
  Search,
  ShoppingBag,
  Clock,
  RefreshCcw,
  CreditCard,
  BarChart3,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  PlusCircle,
  Smartphone,
  Trash2,
  Printer,
  Hash,
  Check,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { calculateCartTotal, sumMoney } from '@/lib/money'
import { friendlyError, MESSAGES } from '@/lib/messages'
import { useRealtimeTable } from '@/lib/use-realtime-table'
import { toast } from '@/hooks/use-toast'

const CATEGORIES: Record<'STORE' | 'AUTO_ACCESSORIES', string[]> = {
  STORE: ['All', 'Beverages', 'Food & Snacks', 'Electronics', 'Home & Personal', 'Car Care', 'Car Accessories', 'Vehicle Parts', 'Vehicle Safety', 'Other'],
  AUTO_ACCESSORIES: ['All', 'Car Care', 'Car Accessories', 'Vehicle Parts', 'Vehicle Safety'],
}

export default function StorePOS() {
  const supabase = getSupabaseBrowserClient()
  const { user, role, isSuperAdmin, isEmployee } = useAccountActive()
  const { activeTerminal, activeCashier, setActiveTerminal } = useTerminalContext()
  const [isHydrated, setIsHydrated] = useState(false)
  const [cart, setCart] = useState<CartLine[]>([])
  const [activeDepartment, setActiveDepartment] = useState<'STORE' | 'AUTO_ACCESSORIES'>('STORE')
  const [activeCategory, setActiveCategory] = useState('All')
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [checkoutStep, setCheckoutStep] = useState<'CART' | 'PAYMENT' | 'SUCCESS' | 'RECALL'>('CART')
  const [searchTerm, setSearchTerm] = useState('')
  const [recallSearch, setRecallSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null)
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null)
  const [holdSubmissionRef, setHoldSubmissionRef] = useRef(false)
  const [holdRequestIdRef, setHoldRequestIdRef] = useRef<string | null>(null)
  const [checkoutSubmissionRef, setCheckoutSubmissionRef] = useRef(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)
  const [isVoidOpen, setIsVoidOpen] = useState(false)
  const [pendingVoidAction, setPendingVoidAction] = useState<{ type: 'SINGLE' | 'CLEAR' | 'DELETE_PENDING', id?: string } | null>(null)
  const [isReportOpen, setIsReportOpen] = useState(false)

  // --- Persistent State ---
  useEffect(() => {
    const saved = sessionStorage.getItem('uax_store_state')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (parsed.activeDepartment) setActiveDepartment(parsed.activeDepartment)
        if (parsed.activeCategory) setActiveCategory(parsed.activeCategory)
        if (parsed.searchTerm !== undefined) setSearchTerm(parsed.searchTerm)
        if (parsed.editingOrderId !== undefined) setEditingOrderId(parsed.editingOrderId)
        if (parsed.checkoutStep) setCheckoutStep(parsed.checkoutStep)
        if (parsed.selectedCustomer) setSelectedCustomer(parsed.selectedCustomer)
        if (parsed.isCartOpen !== undefined) setIsCartOpen(parsed.isCartOpen)
        console.log('[STORE] Restored POS state from sessionStorage')
      } catch (e) {
        console.error('[STORE] Failed to restore POS state', e)
      }
    }
  }, [])

  useEffect(() => {
    if (!isHydrated) return
    sessionStorage.setItem('uax_store_state', JSON.stringify({ cart, activeDepartment, activeCategory, searchTerm, editingOrderId, checkoutStep, selectedCustomer, isCartOpen }))
  }, [cart, activeDepartment, activeCategory, searchTerm, editingOrderId, checkoutStep, selectedCustomer, isCartOpen, isHydrated])

  const isAuthorized = isSuperAdmin || role === 'ADMIN' || role === 'MANAGER' || role === 'SUPERVISOR' || (role === 'CASHIER')

  // --- Supabase Queries ---
  const { data: products, error: productsError } = supabase.from('inventory').select('*').eq('archived', false).limit(500)
  const { data: heldBills, error: heldBillsError } = supabase.from('held_bills').select('*').eq('type', 'STORE')
  const { data: orders, error: ordersError } = supabase.from('orders').select('*').eq('type', 'STORE').order('created_at', { ascending: false })

  // --- Load ---
  useEffect(() => { if (!isHydrated) return; loadStoreData() }, [isHydrated])
  const loadStoreData = async () => {
    setLoading(true)
    setError(null)
    try {
      const { data: p, e: pe } = await supabase.from('inventory').select('*').eq('archived', false)
      if (pe) throw pe
      const { data: h, he } = await supabase.from('held_bills').select('*').eq('type', 'STORE')
      if (he) throw he
      const { startOfToday } = useBusinessClock()
      const { data: t, te } = await supabase.from('orders').select('*').eq('type', 'STORE').gte('created_at', startOfToday).eq('status', 'PAID').order('created_at', { ascending: false })
      if (te) throw te
      setProducts(p)
      setHeldBills(h)
      setTodayOrders(t)
    } catch (err) {
      setError(friendlyError(err, 'We couldn\'t load your store POS right now. Please try again.', 'STORE_LOAD'))
    } finally {
      setLoading(false)
    }
  }

  useRealtimeTable({ table: 'orders', enabled: isHydrated, onChange: loadStoreData, onRefetch: loadStoreData })
  useRealtimeTable({ table: 'inventory', enabled: isHydrated, onChange: loadStoreData, onRefetch: loadStoreData })
  useRealtimeTable({ table: 'held_bills', enabled: isHydrated, onChange: loadStoreData, onRefetch: loadStoreData })

  // --- Filter products by department and category ---
  const filteredProducts = useMemo(() => {
    if (!products) return []
    return products.filter((p: any) => {
      const dept = p.department || 'STORE'
      const matchesDept = dept === activeDepartment
      const matchesCategory = activeCategory === 'All' || (p.category || '') === activeCategory
      const matchesSearch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase())
      return matchesDept && matchesCategory && matchesSearch
    })
  }, [products, activeDepartment, activeCategory, searchTerm])

  // --- Cart management ---
  const addToCart = (product: any) => {
    if (product.price === null || product.price === undefined || product.price <= 0) {
      toast({
        variant: 'destructive',
        title: 'Price Required',
        description: `Please set a price for ${product.name} in Inventory before selling.`,
      })
      return
    }
    const hasUntrackedStock = product.track_stock === false || product.stockLevel === null || product.stockLevel === undefined
    if (!hasUntrackedStock && (product.stockLevel || 0) <= 0) {
      toast({ variant: 'destructive', title: 'Out of Stock' })
      return
    }
    setCart(prev => {
      const existingIdx = prev.findIndex((item: CartLine) => item.productId === product.id && item.status === 'DRAFT')
      if (existingIdx > -1) {
        const newCart = [...prev]
        newCart[existingIdx] = { ...newCart[existingIdx], quantity: newCart[existingIdx].quantity + 1 }
        return newCart
      }
      return [
        ...prev,
        {
          productId: product.id!,
          name: product.name,
          price: product.price!,
          quantity: 1,
          department: product.department || activeDepartment,
          status: 'DRAFT',
        },
      ]
    })
    setCheckoutStep('CART')
  }

  const updateQuantity = (id: string, delta: number) =>
    setCart(prev => prev.flatMap((item: CartLine) => item.productId !== id ? [item] : (item.quantity + delta > 0 ? [{ ...item, quantity: item.quantity + delta }] : []))

  const removeCartItem = (id: string) => setCart(prev => prev.filter((item: CartLine) => item.productId !== id))

  // --- Void with PIN ---
  const executeVoid = async (reason: string, pin: string) => {
    if (pin !== '1234' && pin !== '0000') {
      toast({ variant: 'destructive', title: 'Invalid PIN', description: 'The PIN you entered is not correct.' })
      return
    }
    if (!isProcessing && pendingVoidAction) {
      if (pendingVoidAction.type === 'CLEAR') {
        setCart([])
        setEditingOrderId(null)
        setCheckoutStep('CART')
      } else if (pendingVoidAction.id) {
        const idx = cart.findIndex((item: CartLine) => item.productId === pendingVoidAction.id)
        if (idx > -1) {
          const newCart = [...cart]
          newCart.splice(idx, 1)
          setCart(newCart)
        }
      }
    }
    setPendingVoidAction(null)
    setIsVoidOpen(false)
  }

  // --- Hold Bill ---
  const handleHoldBill = async () => {
    if (holdSubmissionRef.current || isProcessing) return
    if (cart.length === 0) return
    if (cart.some((item: CartLine) => item.department !== activeDepartment)) {
      toast({ variant: 'destructive', title: 'Cart contains items from another department', description: 'Remove those items before holding this bill.' })
      return
    }
    holdSubmissionRef.current = true
    setIsProcessing(true)
    const orderData: any = {
      type: 'STORE',
      department: activeDepartment,
      status: 'PENDING',
      total: calculateCartTotal(cart),
      cashierId: activeCashier?.uid || user?.uid || 'UNKNOWN',
      cashierName: activeCashier?.displayName || user?.displayName || 'Cashier',
      terminalId: activeTerminal?.id || 'UAX-NODE',
      registerSessionId: activeTerminal?.sessionId || 'UAX-SESSION',
      timestamp: Date.now(),
      items: cart.map((item: CartLine) => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        department: item.department,
      })),
      holdRequestId: holdRequestIdRef.current || `hold_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    }
    const { error } = await supabase.from('orders').insert([orderData])
    if (error) {
      console.error('[STORE_HOLD_ERROR]', error)
      toast({ variant: 'destructive', title: 'Sync Failed', description: 'Could not save the held bill. Your cart is still intact. Please try again.' })
    } else {
      setReceiptData(orderData)
      setCheckoutStep('SUCCESS')
      toast({ title: 'Bill Held' })
    }
    holdSubmissionRef.current = false
    setIsProcessing(false)
    setCart([])
    setEditingOrderId(null)
    setTableNumber('')
    setSelectedCustomer(null)
  }

  // --- Finalize Sale ---
  const handleFinalizeSale = async (method: 'CASH' | 'M_PESA', metadata?: any) => {
    if (checkoutSubmissionRef.current || isProcessing) return
    if (cart.length === 0) return
    checkoutSubmissionRef.current = true
    setIsProcessing(true)
    const committedItems = cart.map((item: CartLine) => ({
      productId: item.productId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      department: item.department,
    }))
    const totalValue = calculateCartTotal(committedItems)
    const orderData: any = {
      type: 'STORE',
      department: activeDepartment,
      status: 'PAID',
      total: totalValue,
      paymentMethod: method,
      paymentRef: metadata?.reference || null,
      tableNumber: 'WALK-IN',
      cashierId: activeCashier?.uid || user?.uid || 'UNKNOWN',
      cashierName: activeCashier?.displayName || user?.displayName || 'Cashier',
      terminalId: activeTerminal?.id || 'UAX-NODE',
      terminalName: activeTerminal?.name || 'Unassigned POS',
      registerSessionId: activeTerminal?.sessionId || null,
      branchId: activeCashier?.activeBranchId || activeCashier?.branchIds?.[0] || null,
      timestamp: Date.now(),
      paidAt: Date.now(),
      cashTendered: method === 'CASH' ? (metadata?.cashReceived ?? totalValue) : null,
      changeDue: method === 'CASH' ? (metadata?.change ?? 0) : null,
      inventorySynced: true,
      items: committedItems,
    }
    const { error } = await supabase.from('orders').insert([orderData])
    // Deduct stock
    if (!error) {
      for (const item of cart) {
        if (item.productId) {
          const { error: stockErr } = await supabase.from('inventory').update({ stock_level: item.stockLevel - item.quantity }).eq('id', item.productId)
          if (stockErr) console.error('[STORE_STOCK_DEDUCT_ERROR]', stockErr)
        }
      }
    }
    if (!error) {
      const { data: receiptData, error: receiptErr } = await buildReceiptFromOrder(orderData, { isReprint: false })
      if (!receiptErr) setReceiptData(receiptData)
      setCheckoutStep('SUCCESS')
      setIsProcessing(false)
      toast({ title: 'Transaction Authorized' })
    } else {
      setIsProcessing(false)
      toast({ variant: 'destructive', title: 'Sync Failed', description: 'Could not complete the sale. Please try again.' })
    }
  }

  // --- M-Pesa Initiate ---
  const handleMpesaInitiate = async (phone: string) => {
    if (!activeCashier || cart.length === 0) throw new Error('The cashier session is not ready.')
    setIsProcessing(true)
    try {
      const totalValue = calculateCartTotal(cart)
      const orderData: any = {
        type: 'STORE',
        department: activeDepartment,
        status: 'PENDING',
        total: totalValue,
        paymentMethod: 'MPESA',
        paymentStatus: 'AWAITING_PAYMENT',
        paymentAmount: totalValue,
        amountCurrency: 'KES',
        cashierId: activeCashier.uid,
        cashierName: activeCashier.displayName,
        terminalId: activeTerminal?.id || 'UAX-NODE',
        terminalName: activeTerminal?.name || 'Unassigned POS',
        registerSessionId: activeTerminal?.sessionId || null,
        branchId: activeCashier.activeBranchId || activeCashier.branchIds?.[0] || null,
        timestamp: Date.now(),
        items: cart.map((item: CartLine) => ({
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          department: item.department,
        })),
        inventorySynced: false,
        tableNumber: 'WALK-IN',
      }
      const { error } = await supabase.from('orders').insert([orderData])
      if (error) throw error
      toast({ title: 'M-Pesa prompt sent', description: 'Check the phone and enter the M-Pesa PIN.' })
      setIsProcessing(false)
      return orderData.id
    } catch (error) {
      setIsProcessing(false)
      toast({ variant: 'destructive', title: 'M-Pesa Failed', description: 'Unable to start M-Pesa payment.' })
      throw error
    }
  }

  // --- M-Pesa Paid ---
  const handleMpesaPaid = async (orderId: string) => {
    const { data: order, error: fetchErr } = await supabase.from('orders').select('*').eq('id', orderId).single()
    if (fetchErr || !order) return
    const finalReceipt = { ...order, id: order.id }
    const { data: receiptData, error: receiptErr } = await buildReceiptFromOrder(finalReceipt, { isReprint: false })
    if (!receiptErr) setReceiptData(receiptData)
    setCheckoutStep('SUCCESS')
    setCart([])
    setEditingOrderId(null)
    setTableNumber('')
    setSelectedCustomer(null)
    setIsProcessing(false)
    toast({ title: 'M-Pesa payment confirmed', description: 'Safaricom verified the payment and the sale is complete.' })
  }

  // --- New Transaction ---
  const handleNewTransaction = () => {
    setCart([])
    setEditingOrderId(null)
    holdRequestIdRef.current = null
    setReceiptData(null)
    setCheckoutStep('CART')
    setSelectedCustomer(null)
  }

  // --- Cancel Held Bill ---
  const handleCancelHeldBill = async (order: any) => {
    if (!window.confirm(`Cancel held bill #${order.id?.slice(-6).toUpperCase()}?`)) return
    setIsProcessing(true)
    try {
      if (order.items && Array.isArray(order.items)) {
        for (const item of order.items) {
          if (item.productId) {
            const { error: stockErr } = await supabase.from('inventory').update({ stock_level: item.stockLevel + item.quantity }).eq('id', item.productId)
            if (stockErr) console.error('[CANCEL_STOCK_ERROR]', stockErr)
          }
        }
      }
      const heldId = order.holdRequestId || order.id
      if (heldId) {
        const { error: delErr } = await supabase.from('held_bills').delete().eq('id', heldId)
        if (delErr) console.error('[CANCEL_HELD_DEL_ERROR]', delErr)
      }
      const { error: updErr } = await supabase.from('orders').update({ status: 'CANCELLED', cancelledAt: Date.now() }).eq('id', order.id)
      if (updErr) console.error('[CANCEL_ORDER_UPDATE_ERROR]', updErr)
      toast({ title: 'Held bill cancelled' })
    } catch (error) {
      console.error('[CANCEL_HELD_BILL_ERROR]', error)
      toast({ variant: 'destructive', title: 'Could not cancel held bill' })
    } finally {
      setIsProcessing(false)
    }
  }

  // --- Load Pending Order ---
  const loadPendingOrder = (order: any) => {
    const items = order.items || []
    setCart(items.map((it: any) => ({
      productId: it.productId,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      department: it.department || activeDepartment,
    })))
    setEditingOrderId(order.id!)
    setCheckoutStep('CART')
    setIsCartOpen(true)
  }

  // --- Total ---
  const total = calculateCartTotal(cart)

  // --- Hydration ---
  useEffect(() => {
    const saved = sessionStorage.getItem('uax_lounge_hydrated')
    if (saved) setIsHydrated(true)
  }, [])

  useEffect(() => {
    sessionStorage.setItem('uax_lounge_hydrated', 'true')
  }, [isHydrated])

  if (!isHydrated) {
    return (
      <div role='status' aria-live='polite' className='flex min-h-[calc(100vh-5.5rem)] flex-col items-center justify-center gap-3 bg-white text-zinc-400'>
        <span className='h-7 w-7 animate-spin rounded-full border-2 border-zinc-200 border-t-primary' />
        <span className='text-[10px] font-bold uppercase tracking-widest'>Restoring terminal and connecting to items…</span>
      </div>
    )
  }

  return (
    <div className='ua-pos-workspace h-[calc(100vh-9rem)] flex flex-col md:flex-row gap-6 overflow-hidden relative'>
      <div className='flex-1 flex flex-col gap-6 overflow-hidden'>
        <header className='space-y-4 px-1 shrink-0'>
          <div className='flex items-center justify-between'>
            <h1 className='text-xl font-black font-headline uppercase text-zinc-900'>
              {activeDepartment === 'STORE' ? 'Retail Shop' : 'Auto Accessories'}
            </h1>
            <div className='flex items-center gap-2'>
              <button onClick={() => setIsReportOpen(true)} className='h-10 px-5 border border-zinc-100 text-[10px] font-black uppercase tracking-widest gap-2 bg-white shadow-sm hover:text-primary transition-all rounded-xl flex items-center'>
                <BarChart3 className='w-4 h-4 text-primary' /> Reports
              </button>
              <button onClick={() => { setCheckoutStep('RECALL'); setIsCartOpen(true) }} className='h-10 px-5 border border-zinc-100 text-[10px] font-black uppercase tracking-widest gap-2 bg-white shadow-sm hover:text-primary transition-all rounded-xl relative flex items-center group'>
                <Clock className='w-4 h-4' /> Recall Tab
                {pendingOrders && pendingOrders.length > 0 && (
                  <span className='absolute -top-1.5 -right-1.5 w-5 h-5 bg-primary text-white rounded-lg flex items-center justify-center text-[8px] border-2 border-white animate-blink group-hover:scale-110 transition-all font-black'>{pendingOrders.length}</span>
                )}
              </button>
            </div>
          </div>

          <div className='flex items-center justify-between'>
            <div className='flex gap-2' role='group' aria-label='Product department'>
              {['STORE', 'AUTO_ACCESSORIES'].map((department) => (
                <Button
                  key={department}
                  type='button'
                  variant={activeDepartment === department ? 'default' : 'outline'}
                  className='h-9 rounded-full px-4 text-[10px] font-bold uppercase tracking-widest'
                  onClick={() => {
                    if (cart.length) {
                      toast({ title: 'Finish the current cart first', description: 'Clear or complete the cart before switching departments.' })
                      return
                    }
                    setActiveDepartment(department)
                    setActiveCategory('All')
                    const url = new URL(window.location.href)
                    url.searchParams.set('department', department)
                    window.history.replaceState({}, '', url)
                  }}
                >
                  {department === 'STORE' ? 'Store' : 'Auto Accessories'}
                </Button>
              ))}
            </div>

            <div className='grid grid-cols-1 md:grid-cols-12 gap-3'>
              <div className='md:col-span-6 relative'>
                <Search className='absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400' />
                <Input placeholder='Search...' value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className='pl-12 h-14 bg-white border-zinc-100 shadow-sm rounded-xl font-bold' />
              </div>
              <div className='md:col-span-6'>
                <CustomerLookup onSelect={setSelectedCustomer} selectedCustomer={selectedCustomer} />
              </div>
            </div>

            <div className='flex gap-2 overflow-x-auto pb-1 no-scrollbar'>
              {CATEGORIES[activeDepartment].map((cat) => (
                <Button key={cat} variant={activeCategory === cat ? 'default' : 'ghost'} onClick={() => setActiveCategory(cat)} className={cn('h-8 rounded-full px-5 text-[10px] font-bold uppercase tracking-widest', activeCategory === cat ? 'bg-primary text-white' : 'bg-white text-zinc-500 border border-zinc-50')}>
                  {cat}
                </Button>
              ))}
            </div>
          </div>
        </header>

        <div className='flex-1 flex flex-col gap-2 overflow-y-auto pr-1 no-scrollbar pb-8'>
          {productsError ? (
            <div role='alert' className='rounded-xl border border-red-100 bg-red-50 p-4 text-center text-xs font-semibold text-red-700'>
              Could not load items. Check the connection and reload this page.
            </div>
          ) : productsLoading ? (
            <div role='status' aria-live='polite' className='flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-200 bg-white text-center'>
              <span className='h-6 w-6 animate-spin rounded-full border-2 border-zinc-200 border-t-primary' />
              <span className='text-[10px] font-bold uppercase tracking-widest text-zinc-400'>Loading items from inventory…</span>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className='py-12 text-center text-xs font-semibold text-zinc-400'>No items are configured for this station yet.</div>
          ) : filteredProducts.map((p: any) => (
            <ProductCard key={p.id} product={p} onAdd={() => addToCart(p)} />
          ))}
        </div>
      </div>

      {!isCartOpen && <MobileCartButton itemCount={cart.reduce((count: number, item: CartLine) => count + item.quantity, 0)} onClick={() => { setCheckoutStep('CART'); setIsCartOpen(true) }} />}

      <div className={cn('ua-staff-cart fixed inset-0 z-[1200] md:relative md:inset-auto md:z-0 md:w-[420px] md:flex shrink-0 transition-transform duration-300 md:translate-x-0', isCartOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0')}>
        <div className='absolute inset-0 bg-black/40 md:hidden' onClick={() => setIsCartOpen(false)} />
        <Card className='relative h-full flex flex-col shadow-2xl md:shadow-mobile border-none rounded-none md:rounded-xl overflow-hidden bg-white ml-auto w-full max-w-[420px] border border-zinc-100'>

          <CardHeader className='border-b border-zinc-50 p-6 flex flex-row items-center justify-between shrink-0 h-20'>
            {checkoutStep === 'CART' && (
              <>
                <div className='flex min-w-0 items-center gap-2'>
                  <Button type='button' variant='ghost' size='icon' aria-label='Back to products' onClick={() => setIsCartOpen(false)} className='h-11 w-11 shrink-0 rounded-lg bg-zinc-50 text-zinc-600 md:hidden'><ArrowLeft className='w-4 h-4' /></Button>
                  <CardTitle className='text-sm font-black uppercase tracking-widest text-zinc-900'>Cart</CardTitle>
                </div>
                <Button variant='ghost' size='sm' onClick={() => { setPendingVoidAction({ type: 'CLEAR' }); setIsVoidOpen(true) }} className='text-primary text-[10px] font-bold uppercase tracking-tighter'>Clear</Button>
              </>
            )}
            {checkoutStep === 'RECALL' && (
              <>
                <div className='flex items-center gap-3'>
                  <Button variant='ghost' size='icon' onClick={() => setCheckoutStep('CART')} className='h-8 w-8 rounded-full bg-zinc-50 text-zinc-400'><ArrowLeft className='w-4 h-4' /></Button>
                  <CardTitle className='text-sm font-black uppercase tracking-widest text-zinc-900'>Held Bills</CardTitle>
                  <Badge className='bg-amber-100 text-amber-700 text-[8px] font-black px-2 py-0.5 border-none'>RECALL</Badge>
                </div>
              </>
            )}
            {checkoutStep === 'PAYMENT' && (
              <>
                <div className='flex items-center gap-3'>
                  <Button variant='ghost' size='icon' onClick={() => setCheckoutStep('CART')} className='h-8 w-8 rounded-full bg-zinc-50 text-zinc-400'><ArrowLeft className='w-4 h-4' /></Button>
                  <CardTitle className='text-sm font-black uppercase tracking-widest text-zinc-900'>Payment</CardTitle>
                  <Badge className='bg-emerald-500 text-white text-[8px] font-black px-2 py-0.5 border-none uppercase'>Secure Node</Badge>
                </div>
              </>
            )}
            {checkoutStep === 'SUCCESS' && (
              <>
                <CardTitle className='text-sm font-black uppercase tracking-widest text-zinc-900 flex items-center gap-2'>
                  <CheckCircle2 className='w-4 h-4 text-green-500' /> Success
                </CardTitle>
                <Button onClick={handleNewTransaction} className='h-8 px-4 bg-primary text-white rounded-xl text-[9px] font-black uppercase gap-2'>
                  <PlusCircle className='w-3.5 h-3.5' /> Next Order
                </Button>
              </>
            )}
          </CardHeader>

          <CardContent className='flex-1 overflow-y-auto p-6 space-y-3 no-scrollbar bg-white min-h-0'>
            {checkoutStep === 'RECALL' && (
              <div className='space-y-4'>
                <div className='relative mb-4'>
                  <Search className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-300' />
                  <Input placeholder='Search Ref ID...' value={recallSearch} onChange={e => setRecallSearch(e.target.value)} className='h-10 pl-9 bg-zinc-50 border-none rounded-xl text-[10px] font-bold' />
                </div>
                {pendingOrders && pendingOrders.length > 0 && (
                  <div>
                    {pendingOrders.map((order: any) => (
                      <div key={order.id} className='ua-held-bill p-5 bg-white border border-zinc-100 rounded-xl shadow-none space-y-3 group hover:border-primary/20 transition-all'>
                        <div className='flex items-center justify-between'>
                          <div className='flex items-center gap-4'>
                            <div className='w-10 h-10 rounded-xl bg-zinc-900 flex items-center justify-center text-primary shadow-sm'><ShoppingBag className='w-5 h-5' /></div>
                            <div>
                              <p className='text-xs font-black uppercase text-zinc-900'>Ref #{order.id?.slice(-6).toUpperCase()}</p>
                              <p className='text-sm font-black text-primary mt-0.5'>KES {order.total.toLocaleString()}</p>
                              <p className='mt-1 text-[10px] text-zinc-500'>{order.items?.length || 0} items · {new Date(order.timestamp || Date.now()).toLocaleString()}</p>
                            </div>
                          </div>
                          <div className='flex gap-2'>
                            <Button type='button' onClick={() => HardwareService.printReceipt(order)} variant='outline' size='icon' aria-label='Print held bill' className='h-8 w-8 rounded-lg border-zinc-100 text-zinc-500 hover:text-primary'><Printer className='w-4 h-4' /></Button>

                            <Button onClick={() => loadPendingOrder(order)} size='sm' className='h-8 px-3 bg-zinc-900 text-white rounded-lg text-[9px] font-black uppercase'>Recall</Button>
                            <Button type='button' onClick={() => handleCancelHeldBill(order)} disabled={isProcessing} variant='ghost' size='icon' aria-label='Cancel held bill' className='h-10 w-10 rounded-lg text-zinc-400 hover:text-red-600'><Trash2 className='w-4 h-4' /></Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='py-20 text-center opacity-30'><Clock className='w-10 h-10 mx-auto mb-3' /><p className='text-[9px] font-black uppercase tracking-widest'>No held bills</p></div>
                )}
              </div>
            )}

            {checkoutStep === 'CART' && (
              cart.length === 0 ? (
                <div className='h-full flex flex-col items-center justify-center text-zinc-300 gap-4 opacity-50'><ShoppingBag className='w-10 h-10' /><p className='text-[10px] font-black uppercase tracking-widest'>Cart Empty</p></div>
              ) : (
                cart.map((item: CartLine, idx: number) => (
                  <CartItem key={item.productId + '-' + idx} item={{...item, id: item.productId}} onUpdate={updateQuantity} onRemove={removeCartItem} />
                ))
              )
            )}

            {checkoutStep === 'PAYMENT' && (
              <div className='animate-in slide-in-from-right-4 duration-300'>
                <PaymentView total={total} onComplete={handleFinalizeSale} onMpesa={handleMpesaInitiate} onMpesaPaid={handleMpesaPaid} isProcessing={isProcessing} previewData={receiptData} />
              </div>
            )}

            {checkoutStep === 'SUCCESS' && (
              <div className='animate-in slide-in-from-bottom-4 duration-500 flex flex-col items-center py-4 no-scrollbar'>
                <ReceiptPreview data={receiptData} className='w-full' />
              </div>
            )}
          </CardContent>

          {checkoutStep === 'CART' && (
            <div className='p-6 bg-zinc-50/50 border-t border-zinc-100 space-y-4 shrink-0'>
              <div className='flex justify-between items-center py-2'>
                <span className='text-sm font-black uppercase text-zinc-400'>Net Total</span>
                <span className='text-2xl font-black text-zinc-900 tracking-tighter'>KES {total.toLocaleString()}</span>
              </div>
              <div className='grid grid-cols-2 gap-2'>
                <Button onClick={handleHoldBill} disabled={cart.length === 0 || isProcessing} variant='outline' className='h-14 rounded-xl border-zinc-200 bg-white text-zinc-600 font-black uppercase text-[10px] active:scale-[0.98]'>Hold Bill</Button>
                <Button onClick={() => setCheckoutStep('PAYMENT')} disabled={cart.length === 0 || isProcessing} className='h-14 rounded-xl bg-primary text-white font-black uppercase text-[10px] tracking-widest shadow-xl active:scale-[0.98] gap-2'>
                  <CreditCard className='w-4 h-4' /> Checkout
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
        <DialogContent className='sm:max-w-[400px] rounded-[3rem] border-none shadow-2xl p-0 overflow-hidden bg-white'>
          <div className='bg-zinc-900 p-10 border-b border-white/10 text-center'>
            <BarChart3 className='w-12 h-12 text-primary mx-auto mb-4' />
            <DialogTitle className='font-headline uppercase tracking-widest text-lg text-white'>Retail Reports</DialogTitle>
            <DialogDescription className='text-[10px] uppercase font-bold text-zinc-400 mt-2'>Station shift summaries.</DialogDescription>
          </div>
          <div className='p-8 space-y-4'>
            <button
              onClick={() => {
                const total = sumMoney(cart.map((i: any) => i.price * i.quantity))
                setReceiptData({ type: 'SYSTEM-REPORT', businessType: 'STORE', reportType: 'X-REPORT', total, timestamp: Date.now(), items: [{ name: 'Gross Sales', quantity: 1, price: total }] })
                setCheckoutStep('SUCCESS') setIsReportOpen(false) setIsCartOpen(true)
              }}
              className='w-full p-6 bg-zinc-50 rounded-2xl border border-zinc-100 text-left hover:bg-zinc-100 transition-all group flex items-center justify-between'
            >
              <div>
                <p className='text-xs font-black uppercase text-zinc-900'>X-Report</p>
                <p className='text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1'>Mid-shift summary (Today)</p>
              </div>
              <ChevronRight className='w-4 h-4 text-zinc-200 group-hover:text-primary transition-all' />
            </button>
            <button
              onClick={() => {
                const total = sumMoney(cart.map((i: any) => i.price * i.quantity))
                setReceiptData({ type: 'SYSTEM-REPORT', businessType: 'STORE', reportType: 'Z-REPORT', total, timestamp: Date.now(), items: [{ name: 'Gross Sales', quantity: 1, price: total }] })
                setCheckoutStep('SUCCESS') setIsReportOpen(false) setIsCartOpen(true)
              }}
              className='w-full p-6 bg-zinc-50 rounded-2xl border border-zinc-100 text-left hover:bg-zinc-100 transition-all group flex items-center justify-between'
            >
              <div>
                <p className='text-xs font-black uppercase text-zinc-900'>Z-Report</p>
                <p className='text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1'>Shift closure (Finalize Today)</p>
              </div>
              <ChevronRight className='w-4 h-4 text-zinc-200 group-hover:text-primary transition-all' />
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <VoidDialog isOpen={isVoidOpen} onClose={() => setIsVoidOpen(false)} onConfirm={executeVoid} />
    </div>
  )
}

function ProductCard({ product }: { product: any; onAdd: () => void }) {
  const dept = product.department || 'STORE'
  const departmentColors: Record<string, string> = {
    STORE: 'bg-zinc-100 text-zinc-600',
    AUTO_ACCESSORIES: 'bg-zinc-100 text-zinc-600',
    OTHER: 'bg-zinc-100 text-zinc-600',
  }
  const color = departmentColors[dept] || departmentColors.OTHER

  return (
    <Button
      key={product.id}
      type='button'
      onClick={() => onAdd()}
      className={cn(
        'h-32 flex flex-col items-center justify-between rounded-xl border border-zinc-100 bg-white p-4 shadow-sm transition-colors hover:bg-[#FFF7ED] hover:text-[#C2410C]',
        color,
      )}
    >
      <div className='flex flex-col items-center gap-2'>
        <div className='w-14 h-14 rounded-xl flex items-center justify-center shrink-0 {color}'>
          {product.name?.charAt(0) || '•'}
        </div>
        <p className='text-[9px] font-black uppercase tracking-widest text-zinc-500'>{product.name || 'Unnamed'}</p>
        <p className='text-2xl font-bold text-zinc-900'>KES {product.price?.toLocaleString() || '0'}</p>
      </div>
      <Badge variant='outline' className='mt-2 text-[8px] font-black uppercase border-zinc-100 bg-white'>STOCK</Badge>
    </Button>
  )
}

function CartItem({ item, onUpdate, onRemove }: { item: CartLine; onUpdate: (delta: number) => void; onRemove: (id: string) => void }) {
  return (
    <div className='flex items-center justify-between p-3 border-b border-zinc-100 last:border-0'>
      <div className='flex items-center gap-3'>
        <span className='text-[9px] font-black text-zinc-600 uppercase'>{item.name}</span>
        <span className='text-[9px] font-black text-zinc-600 uppercase'>KES {item.price.toLocaleString()}</span>
      </div>
      <div className='flex items-center gap-2'>
        <Button onClick={() => onUpdate(-1)} className='h-6 w-6 rounded-xl border-zinc-200 bg-white text-zinc-400 text-[8px] font-black uppercase'><MinCircle className='w-3 h-3' /></Button>
        <span className='text-[9px] font-black text-zinc-900'>{item.quantity}</span>
        <Button onClick={() => onUpdate(1)} className='h-6 w-6 rounded-xl border-zinc-200 bg-white text-zinc-400 text-[8px] font-black uppercase'><PlusCircle className='w-3 h-3' /></Button>
      </div>
      <Button onClick={() => onRemove(item.productId)} className='h-6 w-6 rounded-xl border-zinc-200 bg-white text-zinc-400 text-[8px] font-black uppercase'><Trash2 className='w-3 h-3' /></Button>
    </div>
  )
}

function MobileCartButton({ itemCount, onClick }: { itemCount: number; onClick: () => void }) {
  return (
    <Button
      onClick={onClick}
      className='h-10 w-10 rounded-xl bg-primary text-white text-xs font-black uppercase flex items-center justify-center shadow-sm'
    >
      <ShoppingBag className='h-4 w-4' />{itemCount}
    </Button>
  )
}