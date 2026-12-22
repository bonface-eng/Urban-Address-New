import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/server-permissions';

export const dynamic = 'force-dynamic';

function nairobiDayBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = (key: string) => parts.find((part) => part.type === key)?.value || '';
  const day = `${get('year')}-${get('month')}-${get('day')}`;
  const start = new Date(`${day}T00:00:00+03:00`);
  return { day, startIso: start.toISOString(), endIso: new Date(start.getTime() + 86400000).toISOString(), startMs: start.getTime(), endMs: start.getTime() + 86400000 };
}

export async function GET() {
  const auth = await requirePermission('sales_history');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { supabase, caller } = auth;
  const bounds = nairobiDayBounds();
  const columns = 'id,type,status,total,discount,tax,tip,timestamp_ms,created_at,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_id,cashier_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,items';

  const [ordersResult, archiveResult] = await Promise.all([
    supabase.from('orders').select(columns).eq('cashier_id', caller.id)
      .gte('timestamp_ms', bounds.startMs).lt('timestamp_ms', bounds.endMs)
      .in('status', ['PAID', 'PENDING', 'UNPAID', 'AWAITING_PAYMENT'])
      .order('timestamp_ms', { ascending: true }).limit(2000),
    supabase.from('held_bill_clear_archive')
      .select('order_id,cleared_at,cleared_by,reason,order_snapshot')
      .eq('cashier_id', caller.id).gte('cleared_at', bounds.startIso).lt('cleared_at', bounds.endIso)
      .order('cleared_at', { ascending: true }).limit(500),
  ]);

  if (ordersResult.error) {
    return NextResponse.json({ error: 'Unable to load your daily transactions. Please refresh or contact a manager.' }, { status: 500 });
  }

  const archiveUnavailable = Boolean(archiveResult.error);
  const orders = ordersResult.data || [];
  const paid = orders.filter((order) => String(order.status || '').toUpperCase() === 'PAID');
  const held = orders.filter((order) => ['PENDING', 'UNPAID', 'AWAITING_PAYMENT'].includes(String(order.status || '').toUpperCase()));
  const archived = archiveUnavailable ? [] : ((archiveResult.data || []) as Array<{ order_snapshot: Record<string, unknown> | null }>);

  return NextResponse.json({
    reportDate: bounds.day,
    timezone: 'Africa/Nairobi',
    generatedAt: new Date().toISOString(),
    staff: { id: caller.id, name: caller.displayName, role: String(caller.subject.role || 'STAFF').toUpperCase() },
    transactions: paid,
    heldBills: held,
    clearedHeldBills: archived,
    totals: {
      paidCount: paid.length,
      paidAmount: paid.reduce((sum, order) => sum + Number(order.total || 0), 0),
      heldCount: held.length,
      heldAmount: held.reduce((sum, order) => sum + Number(order.total || 0), 0),
      clearedHeldCount: archived.length,
      clearedHeldAmount: archived.reduce((sum, row) => sum + Number(row.order_snapshot?.total || 0), 0),
    },
    archiveAvailable: !archiveUnavailable,
  });
}
