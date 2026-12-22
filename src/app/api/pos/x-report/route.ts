import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/server-permissions';
import { getPeriodBounds, getPeriodLabel, getStationLabel, parsePeriodParam, parseStationParam, normalizeStationValue } from '@/lib/period-filters';
export const dynamic = 'force-dynamic';
type ArchivedHeldBill = { order_id: string; cleared_at: string; cleared_by: string | null; reason: string | null; order_snapshot: Record<string, unknown> | null };
export async function GET(request: NextRequest) {
  const auth = await requirePermission('sales_history');
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { supabase, caller } = auth;
  const params = request.nextUrl.searchParams;
  const period = parsePeriodParam(params.get('period'), 'TODAY');
  const station = parseStationParam(params.get('station'), 'ALL');
  const bounds = getPeriodBounds(period);
  const columns = 'id,type,department,status,total,discount,tax,tip,timestamp_ms,created_at,payment_method,payment_ref,payment_receipt,cash_tendered,change_due,cashier_id,cashier_name,attendant_name,customer_name,customer_phone,table_number,plate_number,vehicle_make,vehicle_model,vehicle_color,carpet_dimensions,branch_name,items';
  // Match Sales History's RLS-visible dataset; do not incorrectly restrict to cashier_id = caller.id.
  let ordersQuery = supabase.from('orders').select(columns).order('timestamp_ms', { ascending: true }).limit(5000);
  if (bounds.startMs !== null) ordersQuery = ordersQuery.gte('timestamp_ms', bounds.startMs);
  if (bounds.endMs !== null) ordersQuery = ordersQuery.lte('timestamp_ms', bounds.endMs);
  if (station !== 'ALL') ordersQuery = ordersQuery.eq('type', station);
  let archiveQuery = supabase.from('held_bill_clear_archive').select('order_id,cashier_id,cleared_at,cleared_by,reason,order_snapshot').order('cleared_at', { ascending: true }).limit(5000);
  if (bounds.startIso) archiveQuery = archiveQuery.gte('cleared_at', bounds.startIso);
  if (bounds.endIso) archiveQuery = archiveQuery.lte('cleared_at', bounds.endIso);
  const [ordersResult, archiveResult] = await Promise.all([ordersQuery, archiveQuery]);
  if (ordersResult.error) return NextResponse.json({ error: 'Unable to load Sales History for this report. Please refresh or contact a manager.' }, { status: 500 });
  const allRows = ordersResult.data || [];
  const paid = allRows.filter((row) => String(row.status || '').toUpperCase() === 'PAID');
  const held = allRows.filter((row) => ['PENDING','UNPAID','AWAITING_PAYMENT'].includes(String(row.status || '').toUpperCase()));
  const other = allRows.filter((row) => !paid.includes(row) && !held.includes(row));
  const archiveUnavailable = Boolean(archiveResult.error);
  const archived = archiveUnavailable ? [] : ((archiveResult.data || []) as ArchivedHeldBill[]).filter((row) => station === 'ALL' || normalizeStationValue(String(row.order_snapshot?.type || row.order_snapshot?.department || '')) === station);
  const sum = (rows: Array<{ total?: number | null }>) => rows.reduce((total, row) => total + Number(row.total || 0), 0);
  return NextResponse.json({
    reportPeriod: period, reportPeriodLabel: getPeriodLabel(period), station, stationLabel: getStationLabel(station),
    dateRange: bounds.startDate && bounds.endDate && bounds.startDate !== bounds.endDate ? bounds.startDate + ' to ' + bounds.endDate : bounds.startDate || 'All available dates',
    timezone: 'Africa/Nairobi', generatedAt: new Date().toISOString(),
    staff: { id: caller.id, name: caller.displayName, role: String(caller.subject.role || 'STAFF').toUpperCase() },
    transactions: paid, heldBills: held, clearedHeldBills: archived, otherTransactions: other,
    totals: { recordCount: allRows.length, paidCount: paid.length, paidAmount: sum(paid), heldCount: held.length, heldAmount: sum(held), clearedHeldCount: archived.length, clearedHeldAmount: archived.reduce((total,row) => total + Number(row.order_snapshot?.total || 0),0), otherCount: other.length, otherAmount: sum(other) },
    archiveAvailable: !archiveUnavailable,
  });
}