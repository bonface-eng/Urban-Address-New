'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Car,
  Coffee,
  LayoutDashboard,
  Lightbulb,
  Package,
  Printer,
  RefreshCcw,
  ShoppingCart,
  Users,
} from 'lucide-react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { fmtDate, fmtKES, num } from '@/lib/utils'
import { friendlyError } from '@/lib/messages'
import { useRealtimeTable } from '@/lib/use-realtime-table'
import {
  formatActiveFilterSummary,
  getPeriodBounds,
  matchesStation,
  type StationFilter,
} from '@/lib/period-filters'
import { usePeriodStationParams } from '@/lib/use-period-station-params'
import { PeriodStationBar } from '@/components/filters/period-station-bar'
import { buildReceiptFromOrder, type StoredOrderLike } from '@/lib/receipt-builder'
import type { ReceiptData } from '@/lib/receipt-utils'
import { ReceiptDialog } from '@/components/pos/receipt-dialog'
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header'
import { cn } from '@/lib/utils'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts'

type OrderRow = {
  id: string
  type: string
  status: string
  total: number | null
  timestamp_ms: number | null
  created_at: string | null
  payment_method: string | null
  cashier_name: string | null
  department: string | null
}

type InventoryRow = {
  id: string
  name: string
  stock_level: number | null
  min_stock: number | null
  unit: string | null
  archived: boolean | null
  track_stock: boolean | null
  price: number | null
  cost_price: number | null
}

type StaffRow = {
  id: string
  role: string | null
  account_type: string | null
}

type CommissionRow = {
  commission_amount: number | null
  status: string | null
}

type DatePreset = 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'ALL_TIME'

const COLOR_MAP: Record<string, string> = {
  WHITE: '#ffffff',
  SILVER: '#cbd5e1',
  GRAY: '#64748b',
  GREY: '#64748b',
  BLACK: '#18181b',
  BLUE: '#2563eb',
  RED: '#dc2626',
  BURGUNDY: '#881337',
  NAVY: '#1e3a8a',
  GREEN: '#16a34a',
  GOLD: '#eab308',
  BEIGE: '#d4d4d8',
  BROWN: '#78350f',
  YELLOW: '#facc15',
  ORANGE: '#ea580c',
  OTHER: '#a1a1aa',
}

export default function DashboardPage() {
  const supabase = getSupabaseBrowserClient()
  const { role, profile, isSuperAdmin, isEmployee, loading: profileLoading } = useProfile()
  const router = useRouter()
  const { period, station, setPeriod, setStation, hydrated } = usePeriodStationParams({
    defaultPeriod: 'TODAY',
    defaultStation: 'ALL',
  })
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [inventory, setInventory] = useState<InventoryRow[]>([])
  const [staff, setStaff] = useState<StaffRow[]>([])
  const [commissions, setCommissions] = useState<CommissionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [isShiftReportOpen, setIsShiftReportOpen] = useState(false)
  const [shiftReportType, setShiftReportType] = useState<'X' | 'Z'>('X')

  // Determine view mode
  const isPersonalView = !isSuperAdmin && role !== 'ADMIN' && role !== 'MANAGER'
  const isAdminView = isSuperAdmin || role === 'ADMIN' || role === 'MANAGER'

  const filterSummary = formatActiveFilterSummary(period, station)

  // Persistent date filter localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('uax_dashboard_filter', period)
    }
  }, [period])

  useEffect(() => {
    const saved = localStorage.getItem('uax_dashboard_filter') as DatePreset | null
    if (saved) setPeriod(saved)
  }, [])

  const { startOfToday } = useBusinessClock()

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const bounds = getPeriodBounds(period)
      const yBounds = getPeriodBounds('YESTERDAY')
      const fetchStartMs =
        bounds.period === 'TODAY' && yBounds.startMs !== null
          ? yBounds.startMs
          : bounds.startMs

      let ordersQuery = supabase
        .from('orders')
        .select('id,type,status,total,timestamp_ms,created_at,payment_method,cashier_name,department,items')
        .order('timestamp_ms', { ascending: false })
        .limit(2000)
      if (fetchStartMs !== null) ordersQuery = ordersQuery.gte('timestamp_ms', fetchStartMs)
      if (bounds.endMs !== null) ordersQuery = ordersQuery.lte('timestamp_ms', bounds.endMs)
      if (station !== 'ALL') ordersQuery = ordersQuery.eq('type', station)

      let invQuery = supabase
        .from('inventory')
        .select('id,name,stock_level,min_stock,unit,archived,track_stock,price,cost_price')
        .eq('archived', false)
        .limit(2000)
      if (station !== 'ALL') invQuery = invQuery.eq('unit', station)

      let commQuery = supabase
        .from('carwash_commission_ledger')
        .select('commission_amount,status,created_at')
        .limit(2000)
      if (bounds.startIso) commQuery = commQuery.gte('created_at', bounds.startIso)
      if (bounds.endIso) commQuery = commQuery.lte('created_at', bounds.endIso)

      const [ordersRes, invRes, staffRes, commRes] = await Promise.all([
        ordersQuery,
        invQuery,
        supabase.from('profiles').select('id,role,account_type,assigned_units').neq('account_type', 'CLIENT').limit(500),
        commQuery,
      ])
      if (ordersRes.error) throw ordersRes.error
      if (invRes.error) throw invRes.error
      if (staffRes.error) throw staffRes.error
      setOrders((ordersRes.data || []) as OrderRow[])
      setInventory((invRes.data || []) as InventoryRow[])
      const rawStaff = (staffRes.data || []) as Array<StaffRow & { assigned_units?: string[] | null }>
      setStaff(station === 'ALL' ? rawStaff : rawStaff.filter((s) => matchesStation(s.assigned_units, station)))
      setCommissions((commRes.data || []) as CommissionRow[])
      if (commRes.error) {
        console.warn('[DASHBOARD_COMMISSION_WARNING]', commRes.error.message)
      }
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your dashboard summary right now. Please try again.", 'DASHBOARD_LOAD'))
    } finally {
      setLoading(false)
    }
  }, [supabase, period, station])

  useEffect(() => {
    if (!hydrated) return
    loadDashboard()
  }, [loadDashboard, hydrated])

  useRealtimeTable({ table: 'orders', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard })
  useRealtimeTable({ table: 'inventory', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard })
  useRealtimeTable({ table: 'carwash_commission_ledger', enabled: hydrated, onChange: loadDashboard, onRefetch: loadDashboard })

  const data = useMemo(() => {
    const bounds = getPeriodBounds(period)
    const yBounds = getPeriodBounds('YESTERDAY')
    const inPeriod = (o: OrderRow) => {
      if (bounds.period === 'ALL_TIME') return true
      const ms = num(o.timestamp_ms) || (o.created_at ? Date.parse(o.created_at) : 0)
      if (!ms) return false
      return (bounds.startMs === null || ms >= bounds.startMs) && (bounds.endMs === null || ms <= bounds.endMs)
    }
    const inYesterday = (o: OrderRow) => {
      const ms = num(o.timestamp_ms) || (o.created_at ? Date.parse(o.created_at) : 0)
      return Boolean(ms && yBounds.startMs !== null && yBounds.endMs !== null && ms >= yBounds.startMs && ms <= yBounds.endMs)
    }

    const periodOrders = orders.filter(inPeriod)
    const paid = periodOrders.filter((o) => o.status === 'PAID')
    const totalSales = paid.reduce((s, o) => s + num(o.total), 0)
    const yesterdaySales = orders.filter((o) => o.status === 'PAID' && inYesterday(o)).reduce((s, o) => s + num(o.total), 0)
    const averageSale = paid.length > 0 ? totalSales / paid.length : 0

    const byType = (type: StationFilter | string) => paid.filter((o) => o.type === type).reduce((s, o) => s + num(o.total), 0)
    const countByType = (type: string) => paid.filter((o) => o.type === type).length

    const lowStock = inventory.filter((i) => i.track_stock !== false && num(i.stock_level) <= num(i.min_stock))
    const stockRetailValue = inventory.reduce((s, i) => s + Math.max(0, num(i.stock_level)) * num(i.price), 0)
    const postedCommission =
      station === 'ALL' || station === 'CARWASH'
        ? commissions.filter((c) => c.status === 'POSTED').reduce((s, c) => s + num(c.commission_amount), 0)
        : 0

    const unitSales: Record<string, number> = {}
    for (const o of paid) {
      const unit = o.type || o.department || 'OTHER'
      unitSales[unit] = (unitSales[unit] || 0) + num(o.total)
    }
    const topUnit = Object.entries(unitSales).sort((a, b) => b[1] - a[1])[0]

    // Insights - simplified icon determination
    const getIcon = (severity: 'high' | 'medium' | 'low'): React.ComponentType => {
      switch (severity) {
        case 'high': return AlertTriangle
        case 'medium': return ArrowDownRight
        default: return ArrowUpRight
      }
    }

    const result: Array<{ id: string; severity: 'high' | 'medium' | 'low'; title: string; detail: string }> = []
    if (lowStock.length > 0) {
      const names = lowStock.slice(0, 3).map((i) => i.name).join(', ')
      result.push({
        id: 'restock',
        severity: lowStock.length > 3 ? 'high' : 'medium',
        title: `${lowStock.length} item${lowStock.length === 1 ? '' : 's'} need restocking`,
        detail: `Running low: ${names}${lowStock.length > 3 ? `, +${lowStock.length - 3} more` : ''}.`,
      })
    }
    if (topUnit && num(topUnit[1]) > 0) {
      result.push({
        id: 'top-unit',
        severity: 'low',
        title: `Top department: ${topUnit[0]}`,
        detail: `${fmtKES(num(topUnit[1]))} in paid sales (${filterSummary}).`,
      })
    }
    if (period === 'TODAY' && num(yesterdaySales) > 0 && num(totalSales) < num(yesterdaySales)) {
      const drop = num(yesterdaySales) - num(totalSales)
      const pct = (drop / num(yesterdaySales)) * 100
      result.push({
        id: 'sales-drop',
        severity: pct >= 30 ? 'high' : 'medium',
        title: 'Sales trailing yesterday',
        detail: `Today ${fmtKES(totalSales)} vs yesterday ${fmtKES(yesterdaySales)} (${pct.toFixed(0)}% lower so far).`,
      })
    }
    return result.sort((a, b) =>
      (a.severity === 'high' ? 0 : a.severity === 'medium' ? 1 : 2) - (b.severity === 'high' ? 0 : b.severity === 'medium' ? 1 : 2)
    ).slice(0, 2)
  }, [orders, inventory, commissions, period, station, filterSummary])

  // --- Shift Report handlers ---
  const handleOpenShiftReport = (type: 'X' | 'Z') => {
    setShiftReportType(type)
    setIsShiftReportOpen(true)
  }

  const generateShiftReportTxt = (params: {
    type: 'X' | 'Z'
    cashierName: string
    cashierId: string
    periodLabel: string
    orders: OrderRow[]
    heldBills: OrderRow[]
    stats: {
      loungeSales: number
      storeSales: number
      carwashSales: number
      totalSales: number
    }
  }): string => {
    const { type, cashierName, cashierId, periodLabel, orders, heldBills, stats } = params
    const paidOrders = orders.filter((o) => o.status === 'PAID')

    let text = ''
    text += '========================================\n'
    text += `       URBAN AUTO EXPRESS SHIFT ${type} REPORT\n`
    text += '========================================\n'
    text += '\n'
    text += `Report Type: ${type} Report\n`
    text += `Generated: ${new Date().toLocaleString()}\n`
    text += `Cashier: ${cashierName} (${cashierId})\n`
    text += `Period: ${periodLabel}\n`
    text += `Branch: ${stats.loungeSales > 0 ? 'All Branches' : 'N/A'}\n`
    text += '\n'
    text += '----------------------------------------\n'
    text += `SUMMARY\n`
    text += '----------------------------------------\n'
    text += '\n'
    text += `Opening Cash: 0.00\n`
    text += `Total Sales: ${fmtKES(stats.totalSales)}\n`
    text += `Number of Transactions: ${paidOrders.length}\n`
    text += `Gross Sales: ${fmtKES(stats.totalSales)}\n`
    text += `Discounts: 0.00\n`
    text += `Refunds: 0.00\n`
    text += `Voids: 0.00\n`
    text += `Net Sales: ${fmtKES(stats.totalSales)}\n`
    text += '\n'
    text += `Payment Method Breakdown:\n`
    text += `  Cash: 0.00\n`
    text += `  M-Pesa: 0.00\n`
    text += `  Card: 0.00\n`
    text += `  Other: 0.00\n`
    text += '\n'
    text += '----------------------------------------\n'
    text += `DEPARTMENT BREAKDOWN\n`
    text += '----------------------------------------\n'
    text += '\n'
    text += `Lounge & Bar: ${fmtKES(stats.loungeSales)} (${orders.filter((o) => o.type === 'LOUNGE').length} receipts)\n`
    text += `Retail Store: ${fmtKES(stats.storeSales)} (${orders.filter((o) => o.type === 'STORE').length} receipts)\n`
    text += `Carwash Services: ${fmtKES(stats.carwashSales)} (${orders.filter((o) => o.type === 'CARWASH').length} receipts)\n`
    text += '\n'
    text += '----------------------------------------\n'
    text += `TRANSACTION LISTING\n`
    text += '----------------------------------------\n'
    text += '\n'
    text += `Order ID | Type | Date | Time | Total | Status\n`
    text += '---------|------|------|------|-------|--------\n'
    const sortedOrders = [...paidOrders].sort((a, b) => ((b.timestamp_ms || 0) - (a.timestamp_ms || 0)))
    for (const o of sortedOrders.slice(0, 50)) {
      const time = o.timestamp_ms ? new Date(o.timestamp_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
      text += `#${o.id.slice(-6)} | ${o.type || '—'} | ${fmtDate(o.created_at)} | ${time} | ${fmtKES(num(o.total))} | ${o.status}\n`
    }
    text += '\n'
    text += '----------------------------------------\n'
    text += `HELD BILLS\n`
    text += '----------------------------------------\n'
    text += '\n'
    const settledHeldBills = heldBills.filter((b) => b.status === 'PAID' || b.status === 'SETTLED')
    const pendingHeldBills = heldBills.filter((b) => b.status === 'PENDING')
    if (settledHeldBills.length > 0) {
      for (const b of settledHeldBills.slice(0, 20)) {
        const time = b.timestamp_ms ? new Date(b.timestamp_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
        text += `#${b.id.slice(-6)} | ${b.type} | ${fmtDate(b.created_at)} | ${time} | ${fmtKES(num(b.total))} | Settled\n`
      }
    }
    if (pendingHeldBills.length > 0) {
      text += '\nPending Held Bills: ${pendingHeldBills.length}\n'
      for (const b of pendingHeldBills.slice(0, 10)) {
        const time = b.timestamp_ms ? new Date(b.timestamp_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
        text += `#${b.id.slice(-6)} | ${b.type} | ${fmtDate(b.created_at)} | ${time} | ${fmtKES(num(b.total))} | PENDING\n`
      }
    }
    text += '\n'
    text += '----------------------------------------\n'
    text += `ACTIVE STATIONS\n`
    text += '----------------------------------------\n'
    text += '\n'
    text += `Active POS Stations: ${settledHeldBills.length + pendingHeldBills.length}\n`
    text += '\n'
    text += '========================================\n'
    text += `       END OF SHIFT ${type} REPORT\n`
    text += '========================================\n'
    return text
  }

  const handleQuickDownload = (type: 'X' | 'Z') => {
    const reportText = generateShiftReportTxt({
      type,
      cashierName: profile?.displayName || 'Cashier',
      cashierId: profile?.uid || 'STAFF',
      periodLabel: period.replace(/_/g, ' '),
      orders: data,
      heldBills: [],
      stats: {
        loungeSales: data.loungeSales || 0,
        storeSales: data.storeSales || 0,
        carwashSales: data.carwashSales || 0,
        totalSales: data.totalSales || 0,
      },
    })

    const blob = new Blob([reportText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `shift-${type.toLowerCase()}-report.txt`
    a.click()
    URL.revokeObjectURL(url)
    toast({
      title: `Shift ${type}-Report Downloaded`,
      description: `Saved as shift-${type.toLowerCase()}-report.txt (${data.length} receipts itemized)`,
    })
  }

  const handleResumeBill = (bill: OrderRow) => {
    if (bill.type === 'CARWASH') {
      router.push('/carwash/pos')
    } else if (bill.type === 'LOUNGE') {
      router.push('/lounge')
    } else if (bill.type === 'STORE') {
      router.push('/store')
    } else {
      router.push('/pos')
    }
    toast({
      title: 'Opening POS Module',
      description: `Resuming ticket #${bill.id?.slice(0, 8).toUpperCase() || ''}`,
    })
  }

  if (!hydrated) return null

  return (
    <div className='space-y-6 pb-12 max-w-[1600px] mx-auto px-1'>
      <div className='flex flex-col md:flex-row md:items-end justify-between gap-4 px-1 pt-2'>
        <div>
          <PageHeader title='My Node' breadcrumb={['Operations', 'My Node']} className='mb-0' />
          <p className='text-[10px] md:text-xs text-zinc-500 font-black uppercase tracking-widest mt-2'>
            {data.length > 0 ? 'Personal Shift Summary' : 'Global Network Overview'} • {profile?.displayName}
          </p>
        </div>
        <div className='flex flex-col sm:flex-row items-center gap-3'>
          <div className='flex gap-1.5 bg-white p-1.5 rounded-xl border border-zinc-100 shadow-sm overflow-x-auto no-scrollbar w-full sm:w-auto'>
            {['TODAY', 'YESTERDAY', 'LAST_7_DAYS', 'LAST_30_DAYS', 'ALL_TIME'].map((p: any) => (
              <Button
                key={p[0]}
                onClick={() => setPeriod(p[0] as DatePreset)}
                className={cn(
                  'h-9 px-4 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all',
                  period === p[0] ? 'bg-zinc-900 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-zinc-900',
                )}>
                {p[1]}
              </Button>
            ))}
          </div>
          <Badge variant='outline' className='h-10 px-4 gap-2 font-black uppercase text-[9px] tracking-widest shadow-sm rounded-xl bg-white border-zinc-100'>
            <div className='w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse' />{data.length > 0 ? data.length : 0} Active Stations
          </Badge>
        </div>
      </div>

      <div className='grid grid-cols-1 lg:grid-cols-12 gap-6'>
        {/* LEFT COLUMN */}
        <Card className='lg:col-span-12 border-none shadow-mobile rounded-[2.5rem] bg-white overflow-hidden border border-zinc-100'>
          <CardHeader className='p-8 border-b border-zinc-50 flex flex-row items-center justify-between'>
            <div>
              <CardTitle className='text-[11px] font-black uppercase tracking-[0.2em] text-zinc-900'>
                {isAdminView ? 'Revenue Distribution' : 'My Shift Yield'}
              </CardTitle>
              <p className='text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1'>
                Volume for {period.replace(/_/g, ' ')}
              </p>
            </div>
            {isAdminView && (
              <div className='flex items-center gap-2'>
                <Button
                  onClick={() => handleOpenShiftReport('X')}
                  size='sm'
                  className='flex-1 sm:flex-none h-8 px-3.5 bg-zinc-900 hover:bg-zinc-800 text-white text-[9px] font-black uppercase tracking-widest rounded-xl shadow-xs'
                  title='Mid-shift interim sales report'
                >
                  <FileText className='w-3 h-3 mr-1.5' /> X-Report
                </Button>
                <Button
                  onClick={() => handleOpenShiftReport('Z')}
                  size='sm'
                  variant='outline'
                  className='flex-1 sm:flex-none h-8 px-3.5 bg-white border-zinc-200 text-zinc-900 hover:bg-zinc-100 text-[9px] font-black uppercase tracking-widest rounded-xl'
                  title='End-of-shift closing audit'
                >
                  <FileDown className='w-3 h-3 mr-1.5' /> Z-Report
                </Button>
                <Button
                  onClick={() => handleQuickDownload('X')}
                  size='sm'
                  variant='ghost'
                  className='h-8 px-2.5 text-zinc-600 hover:text-zinc-900 text-[8px] font-black uppercase tracking-wider'
                  title='Download download.txt directly'
                >
                  <Download className='w-3 h-3 mr-1' /> .txt
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className='p-0'>
            {/* Personal KPI cells */}
            {isPersonalView && (
              <div className='grid grid-cols-1 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-50 border-b border-zinc-50'>
                <KPIInternalCell title='Lounge & Bar' value={`KES ${data.loungeSales.toLocaleString()}`} color='text-amber-600' />
                <KPIInternalCell title='Retail Store' value={`KES ${data.storeSales.toLocaleString()}`} color='text-zinc-900' />
                <KPIInternalCell title='Carwash' value={`KES ${data.carwashSales.toLocaleString()}`} color='text-primary' />
                <KPIInternalCell title='Period Top Staff' value={data.topCashier?.name || '---'} color='text-blue-600' sub={`KES ${data.topCashier?.volume.toLocaleString() || '0'}`} />
              </div>
            )}

            {/* Admin KPI cells */}
            {isAdminView && (
              <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-50 border-b border-zinc-50'>
                <KPIInternalCell title='Lounge & Bar' value={`KES ${data.loungeSales.toLocaleString()}`} color='text-amber-600' />
                <KPIInternalCell title='Retail Store' value={`KES ${data.storeSales.toLocaleString()}`} color='text-zinc-900' />
                <KPIInternalCell title='Carwash' value={`KES ${data.carwashSales.toLocaleString()}`} color='text-primary' />
                <KPIInternalCell title='Period Top Staff' value={data.topCashier?.name || '---'} color='text-blue-600' sub={`KES ${data.topCashier?.volume.toLocaleString() || '0'}`} />
              </div>
            )}

            {/* Admin global view KPI cells */}
            {isAdminView && (
              <div className='grid grid-cols-1 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-50 border-b border-zinc-50'>
                <KPIInternalCell title='Lounge & Bar' value={`KES ${data.loungeSales.toLocaleString()}`} color='text-amber-600' />
                <KPIInternalCell title='Retail Store' value={`KES ${data.storeSales.toLocaleString()}`} color='text-zinc-900' />
                <KPIInternalCell title='Carwash' value={`KES ${data.carwashSales.toLocaleString()}`} color='text-primary' />
                <KPIInternalCell title='Period Top Staff' value={data.topCashier?.name || '---'} color='text-blue-600' sub={`KES ${data.topCashier?.volume.toLocaleString() || '0'}`} />
              </div>
            )}

            {/* Quick highlights - always visible */}
            <div className='rounded-2xl border border-[#FFEDD5] bg-white p-5 shadow-sm'>
              <div className='flex items-center gap-2'>
                <Lightbulb className='h-4 w-4 text-[#FF6A00]' />
                <h2 className='text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-900'>Daily Highlights</h2>
              </div>
              {data.length === 0 ? (
                <p className='mt-4 rounded-xl border border-dashed border-zinc-200 bg-[#FAF9F7] px-4 py-6 text-center text-sm text-zinc-500'>
                  Everything looks on track right now.
                </p>
              ) : (
                <div className='mt-4 grid gap-3 md:grid-cols-2 3xl:grid-cols-3 4xl:grid-cols-4'>
                  {data.map((insight: any) => {
                    const Icon = getIcon(insight.severity)
                    return (
                      <div key={insight.id} className='rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] p-4'>
                        <div className='flex items-start gap-3'>
                          <span
                            className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${insight.severity === 'high' ? 'bg-red-100 text-red-700' : insight.severity === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-white text-[#FF6A00] ring-1 ring-[#FED7AA]'}`}
                          >
                            <Icon className='h-4 w-4' />
                          </span>
                          <div className='min-w-0'>
                            <p className='text-sm font-bold text-zinc-900'>{insight.title}</p>
                            <p className='mt-0.5 text-xs leading-5 text-zinc-600'>{insight.detail}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className='grid gap-4 lg:grid-cols-3'>
              <DepartmentCard icon={Coffee} label='Lounge' total={data.byType('LOUNGE')} salesCount={data.countByType('LOUNGE')} periodLabel={filterSummary} href='/pos/lounge' />
              <DepartmentCard icon={Car} label='Car Wash' total={data.byType('CARWASH')} salesCount={data.countByType('CARWASH')} periodLabel={filterSummary} href='/pos/carwash' />
              <DepartmentCard icon={Store} label='Retail Shop' total={data.byType('STORE')} salesCount={data.countByType('STORE')} periodLabel={filterSummary} href='/pos/store' />
            </div>

            <div className='grid gap-4 lg:grid-cols-3'>
              <LightStatCard icon={Users} label='Team Members' value={String(staff.length)} sub={station === 'ALL' ? 'Active & pending staff accounts' : `Assigned to ${station}`} />
              <DarkStatCard icon={Banknote} label='Posted Commissions' value={fmtKES(data.postedCommission)} sub={`Car wash · ${filterSummary}`} />
              <LightStatCard icon={AlertTriangle} label='Low Stock Items' value={String(data.lowStock.length)} sub='At or below minimum level' accent={data.lowStock.length > 0} />
            </div>

            <div className='grid gap-4 lg:grid-cols-2'>
              <div className='min-w-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm'>
                <div className='flex items-center justify-between border-b border-zinc-100 px-5 py-4'>
                  <h2 className='text-sm font-bold text-zinc-900'>Recent Sales</h2>
                  <Link href='/sales' className='inline-flex items-center gap-1 text-xs font-bold text-[#FF6A00] hover:text-[#C2410C]'>
                    View all <ArrowRight className='h-3.5 w-3.5' />
                  </Link>
                </div>
                <div className='overflow-x-auto'>
                  <table className='w-full min-w-[520px] text-sm'>
                    <thead>
                      <tr className='border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500'>
                        <th className='px-5 py-3'>Date & Time</th>
                        <th className='px-5 py-3'>Department</th>
                        <th className='px-5 py-3'>Status</th>
                        <th className='px-5 py-3 text-right'>Total</th>
                        <th className='px-5 py-3 text-right'>Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.baseOrders?.slice(0, 8).map((o: any) => (
                        <tr key={o.id} className='border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50'>
                          <td className='px-5 py-3 whitespace-nowrap text-zinc-600'>{fmtDate(num(o.timestamp_ms) || o.created_at)}</td>
                          <td className='px-5 py-3'><span className='rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C]'>{o.type}</span></td>
                          <td className='px-5 py-3'><StatusBadge status={o.status} /></td>
                          <td className='px-5 py-3 text-right font-semibold tabular-nums text-zinc-900'>{fmtKES(num(o.total))}</td>
                          <td className='px-5 py-3 text-right'>
                            <button
                              type='button'
                              onClick={() => openReceipt(o)}
                              aria-label={`View receipt for order #${o.id.slice(0, 8).toUpperCase()}`}
                              className='inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#FED7AA] bg-white px-2.5 text-[11px] font-bold text-[#C2410C] transition:hover:bg-[#FFF7ED]'
                            >
                              <Printer className='h-3 w-3 text-[#FF6A00]' /> Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                      {data.baseOrders?.length === 0 && (
                        <tr><td colSpan={5} className='px-5 py-10 text-center text-sm text-zinc-500'>No sales for this period yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className='min-w-0 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm'>
                <div className='flex items-center justify-between border-b border-zinc-100 px-5 py-4'>
                  <h2 className='text-sm font-bold text-zinc-900'>Low Stock Watchlist</h2>
                  <Link href='/inventory' className='inline-flex items-center gap-1 text-xs font-bold text-[#FF6A00] hover:text-[#C2410C]'>
                    Open inventory <ArrowRight className='h-3.5 w-3.5' />
                  </Link>
                </div>
                <div className='overflow-x-auto'>
                  <table className='w-full min-w-[440px] text-sm'>
                    <thead>
                      <tr className='border-b border-zinc-100 bg-[#FAF9F7] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500'>
                        <th className='px-5 py-3'>Item</th>
                        <th className='px-5 py-3'>Area</th>
                        <th className='px-5 py-3 text-right'>In Stock</th>
                        <th className='px-5 py-3 text-right'>Minimum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lowStock?.slice(0, 8).map((p: any) => (
                        <tr key={p.id} className='border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/50'>
                          <td className='px-5 py-3 font-medium text-zinc-800'>{p.name}</td>
                          <td className='px-5 py-3 text-zinc-500'>{p.unit || '—'}</td>
                          <td className='px-5 py-3 text-right font-bold tabular-nums text-[#C2410C]'>{num(p.stock_level)}</td>
                          <td className='px-5 py-3 text-right tabular-nums text-zinc-500'>{num(p.min_stock)}</td>
                        </tr>
                      ))}
                      {data.lowStock?.length === 0 && (
                        <tr><td colSpan={4} className='px-5 py-10 text-center text-sm text-zinc-500'>All tracked items are well stocked.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </Card>

        {/* RIGHT COLUMN: Charts - admins only */}
        {isAdminView && (
          <div className='lg:col-span-7 md:col-span-12 border-none shadow-mobile rounded-[2.5rem] bg-white overflow-hidden border border-zinc-100'>
            <Card className='p-8 border-b border-zinc-50 flex flex-row items-center justify-between'>
              <div>
                <CardTitle className='text-[11px] font-black uppercase tracking-[0.2em] text-zinc-900'>Revenue Velocity</CardTitle>
                <p className='text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1'>Volume trend during selected period</p>
              </div>
            </CardHeader>
            <CardContent className='p-8'>
              <div className='h-[300px] w-full'>
                <ResponsiveContainer width='100%' height='100%'>
                  <AreaChart data={data.velocityData}>
                    <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='#f1f1f1' />
                    <XAxis dataKey='name' axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888', fontWeight: 'bold' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888', fontWeight: 'bold' }} />
                    <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }} />
                    <Area type='monotone' dataKey='total' stroke='hsl(var(--primary))' fill='hsl(var(--primary))' fillOpacity={0.05} strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>

            <Card className='p-8 border-b border-zinc-50'>
              <CardTitle className='text-[11px] font-black uppercase tracking-[0.2em] text-zinc-900'>Daily Comparisons</CardTitle>
              <p className='text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1'>Departmental performance split</p>
            </CardHeader>
            <CardContent className='p-8'>
              <div className='h-[300px] w-full'>
                <ResponsiveContainer width='100%' height='100%'>
                  <BarChart data={data.departmentalData}>
                    <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='#f1f1f1' />
                    <XAxis dataKey='name' axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888', fontWeight: 'bold' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888', fontWeight: 'bold' }} />
                    <Tooltip cursor={{fill: '#f9f9f9'}} contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }} />
                    <Bar dataKey='value' radius={[8, 8, 0, 0]}>
                      {data.departmentalData.map((entry: any, index: number) => <Cell key={cell-${index}} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </div>
        )}
      </div>
    </div>
  )
}

function KPIInternalCell({ title, value, color = 'text-zinc-900', sub }: any) {
  return (
    <div className='p-8 group hover:bg-zinc-50/50 transition-colors'>
      <p className='text-[9px] font-black uppercase tracking-widest mb-4'>{title}</p>
      <h3 className='text-2xl font-black font-headline text-zinc-900 tracking-tighter leading-none'>{value}</h3>
      {sub && <p className={cn('text-[8px] font-bold uppercase tracking-widest mt-2', color)}>{sub}</p>}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
    CANCELLED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    VOIDED: 'bg-red-50 text-red-700 border-red-200',
    REFUNDED: 'bg-red-50 text-red-700 border-red-200',
  }
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles[status] || 'border-zinc-200 bg-zinc-100 text-zinc-600'}`}>
      {status}
    </span>
  )
}