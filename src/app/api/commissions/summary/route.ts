import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ADMIN_STAFF_ROLES, effectiveRoleKey } from '@/lib/feature-access';
import { getPeriodBounds, parsePeriodParam, parseStationParam } from '@/lib/period-filters';
import {
  buildCommissionsSummary,
  type AttendantProfileInput,
  type CarwashJobInput,
  type LedgerEntryInput,
} from '@/lib/commissions-engine';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: MESSAGES.signInRequired }, { status: 401 });
    }

    const { data: me, error: meErr } = await supabase
      .from('profiles')
      .select('id, uid, display_name, email, role, is_super_admin, status, disabled, assigned_units')
      .eq('id', user.id)
      .maybeSingle();

    if (meErr || !me) {
      return NextResponse.json({ error: MESSAGES.permissionDenied }, { status: 403 });
    }
    if (me.disabled === true || ['suspended', 'deactivated', 'deleted'].includes(String(me.status || '').toLowerCase())) {
      return NextResponse.json({ error: MESSAGES.declinedAccount }, { status: 403 });
    }

    const role = String(me.role || '').toUpperCase();
    const roleKey = effectiveRoleKey(role, me.assigned_units);
    const isAdminOrManager = Boolean(me.is_super_admin) || ADMIN_STAFF_ROLES.has(role);
    const canViewAll =
      isAdminOrManager ||
      role === 'SUPERVISOR' ||
      roleKey === 'CASHIER_CARWASH';
    const isAttendant = role === 'ATTENDANT';

    if (!canViewAll && !isAttendant) {
      return NextResponse.json({ error: MESSAGES.permissionDenied }, { status: 403 });
    }

    const period = parsePeriodParam(request.nextUrl.searchParams.get('period'), 'THIS_MONTH');
    const station = parseStationParam(request.nextUrl.searchParams.get('station'), 'ALL');
    const bounds = getPeriodBounds(period);

    // Non-carwash stations have no car wash attendant commissions.
    if (station !== 'ALL' && station !== 'CARWASH') {
      return NextResponse.json({
        period,
        station,
        periodLabel: bounds.label,
        scope: canViewAll ? 'ALL' : 'SELF',
        canManageStaff: isAdminOrManager,
        rows: [],
        totals: { revenue: 0, commission: 0, tips: 0, payVolume: 0, staffCount: 0, jobCount: 0, pendingReviewCount: 0 },
        mismatchNote: null,
        warnings: [],
      });
    }

    const warnings: string[] = [];

    // 1. Staff list (strictly self-scoped for attendants)
    let staffRows: AttendantProfileInput[] = [];
    if (canViewAll) {
      const { data: sData, error: sErr } = await supabase
        .from('profiles')
        .select('id, uid, display_name, email, role, status, disabled')
        .eq('role', 'ATTENDANT')
        .order('display_name', { ascending: true })
        .limit(500);
      if (sErr) {
        console.error('[COMMISSIONS_STAFF_ERR]', sErr.message);
        warnings.push('Some staff details could not be loaded.');
      } else {
        staffRows = (sData || []) as AttendantProfileInput[];
      }
    } else {
      staffRows = [{
        id: me.id,
        uid: me.uid,
        display_name: me.display_name,
        email: me.email,
        role: me.role,
        status: me.status,
        disabled: me.disabled,
      }];
    }

    // 2. Commission ledger (server-side period & self-scope filter)
    let ledgerQuery = supabase
      .from('carwash_commission_ledger')
      .select('id, ticket_id, line_item_id, attendant_id, attendant_name, service_name, base_amount, rate, commission_amount, entry_type, event_key, status, created_at')
      .order('created_at', { ascending: false })
      .limit(5000);
    if (bounds.startIso) ledgerQuery = ledgerQuery.gte('created_at', bounds.startIso);
    if (bounds.endIso) ledgerQuery = ledgerQuery.lte('created_at', bounds.endIso);
    if (!canViewAll) {
      const selfIds = Array.from(new Set([me.id, me.uid].filter(Boolean).map(String)));
      ledgerQuery = ledgerQuery.in('attendant_id', selfIds);
    }

    // 3. Completed carwash jobs (server-side period & self-scope filter)
    let jobsQuery = supabase
      .from('carwash_jobs')
      .select('id, order_id, attendant_id, attendant_name, plate_number, service, price, tip, commission, status, timestamp_ms, created_at')
      .eq('status', 'COMPLETED')
      .limit(5000);
    if (bounds.startMs !== null) jobsQuery = jobsQuery.gte('timestamp_ms', bounds.startMs);
    if (bounds.endMs !== null) jobsQuery = jobsQuery.lte('timestamp_ms', bounds.endMs);
    if (!canViewAll) {
      const selfIds = Array.from(new Set([me.id, me.uid].filter(Boolean).map(String)));
      jobsQuery = jobsQuery.in('attendant_id', selfIds);
    }

    const [ledgerRes, jobsRes] = await Promise.all([ledgerQuery, jobsQuery]);

    let ledgerRows: LedgerEntryInput[] = [];
    if (ledgerRes.error) {
      console.error('[COMMISSIONS_LEDGER_ERR]', ledgerRes.error.message);
      warnings.push('Commission ledger records are temporarily unavailable.');
    } else {
      ledgerRows = (ledgerRes.data || []) as LedgerEntryInput[];
    }

    let jobRows: CarwashJobInput[] = [];
    if (jobsRes.error) {
      console.error('[COMMISSIONS_JOBS_ERR]', jobsRes.error.message);
      warnings.push('Completed job details could not be loaded for this period.');
    } else {
      jobRows = (jobsRes.data || []) as CarwashJobInput[];
    }

    // 4. Optional order metadata for vehicle make/model/plate enrichment
    const ticketIds = Array.from(new Set([
      ...ledgerRows.map((l) => l.ticket_id),
      ...jobRows.map((j) => j.order_id || ''),
    ].filter(Boolean))).slice(0, 500);

    const ordersById: Record<string, { plate_number?: string | null; vehicle_make?: string | null; vehicle_model?: string | null }> = {};
    if (ticketIds.length > 0) {
      const { data: ordData } = await supabase
        .from('orders')
        .select('id, plate_number, vehicle_make, vehicle_model')
        .in('id', ticketIds);
      for (const o of ordData || []) {
        ordersById[String(o.id)] = {
          plate_number: o.plate_number,
          vehicle_make: o.vehicle_make,
          vehicle_model: o.vehicle_model,
        };
      }
    }

    const summary = buildCommissionsSummary({
      staff: staffRows,
      ledger: ledgerRows,
      jobs: jobRows,
      ordersById,
      periodStartMs: bounds.startMs,
      periodEndMs: bounds.endMs,
    });

    return NextResponse.json({
      period,
      station,
      periodLabel: bounds.label,
      scope: canViewAll ? 'ALL' : 'SELF',
      canManageStaff: isAdminOrManager,
      ...summary,
      warnings,
    });
  } catch (err) {
    console.error('[COMMISSIONS_SUMMARY_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "We couldn't load commission records right now. Please try again." },
      { status: 500 },
    );
  }
}
