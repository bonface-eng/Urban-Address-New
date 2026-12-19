import { NextRequest, NextResponse } from 'next/server';
import { canAccess } from '@/lib/permissions';
import { requirePermission } from '@/lib/server-permissions';
import { matchesStation, parseStationParam } from '@/lib/period-filters';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set([
  'SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SUPERVISOR', 'CASHIER', 'STOREKEEPER', 'ATTENDANT', 'KITCHEN',
]);

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission('staff_view');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;
    const isAdmin = canAccess(caller.subject, 'staff_manage', caller.roleMatrix);
    const station = parseStationParam(request.nextUrl.searchParams.get('station'), 'ALL');

    const baseCols = 'id,display_name,email,role,status,account_type,phone_number,assigned_units,approval_status,disabled';
    const adminCols = `${baseCols},base_salary,pay_frequency,commission_rate_override,start_date,admin_notes`;

    let payFieldsAvailable = isAdmin;
    let rawRows: Array<Record<string, unknown>> = [];

    let query = supabase
      .from('profiles')
      .select(isAdmin ? adminCols : baseCols)
      .order('display_name', { ascending: true })
      .limit(1000);
    if (station !== 'ALL') query = query.contains('assigned_units', [station]);

    const firstRes = await query;
    let finalError = firstRes.error;
    rawRows = (firstRes.data || []) as unknown as Array<Record<string, unknown>>;

    // Graceful fallback when optional pay columns haven't been migrated yet.
    if (finalError && isAdmin && (finalError.code === '42703' || /column .* does not exist/i.test(finalError.message))) {
      payFieldsAvailable = false;
      let fbQuery = supabase
        .from('profiles')
        .select('id,display_name,email,role,status,account_type,phone_number,assigned_units,approval_status,disabled,base_salary')
        .order('display_name', { ascending: true })
        .limit(1000);
      if (station !== 'ALL') fbQuery = fbQuery.contains('assigned_units', [station]);
      const fb = await fbQuery;
      rawRows = (fb.data || []) as unknown as Array<Record<string, unknown>>;
      finalError = fb.error;

      if (finalError && (finalError.code === '42703' || /column .* does not exist/i.test(finalError.message))) {
        let fb2 = supabase
          .from('profiles')
          .select('id,display_name,email,role,status,account_type,phone_number,assigned_units,approval_status,disabled')
          .order('display_name', { ascending: true })
          .limit(1000);
        if (station !== 'ALL') fb2 = fb2.contains('assigned_units', [station]);
        const fb2Res = await fb2;
        rawRows = (fb2Res.data || []) as unknown as Array<Record<string, unknown>>;
        finalError = fb2Res.error;
      }
    }

    if (finalError) {
      console.error('[STAFF_LIST_ERR]', finalError.message);
      return NextResponse.json({ error: "We couldn't load the staff directory right now. Please try again." }, { status: 500 });
    }

    const staffOnly = rawRows
      .filter((r) => r.account_type !== 'CLIENT' || STAFF_ROLES.has(String(r.role || '').toUpperCase()))
      .filter((r) => matchesStation(r.assigned_units as string[] | null, station))
      .map((r) => {
        const base = {
          id: String(r.id),
          display_name: (r.display_name as string | null) ?? null,
          email: String(r.email || ''),
          role: String(r.role || ''),
          status: (r.status as string | null) ?? null,
          account_type: String(r.account_type || 'STAFF'),
          phone_number: (r.phone_number as string | null) ?? null,
          assigned_units: (r.assigned_units as string[] | null) ?? null,
          approval_status: (r.approval_status as string | null) ?? null,
          disabled: (r.disabled as boolean | null) ?? null,
        };
        // Non-admins NEVER receive salary or pay fields in any response.
        if (!isAdmin) return base;
        return {
          ...base,
          base_salary: r.base_salary != null ? Number(r.base_salary) : null,
          pay_frequency: (r.pay_frequency as string | null) ?? 'MONTHLY',
          commission_rate_override:
            r.commission_rate_override != null ? Number(r.commission_rate_override) : null,
          start_date: (r.start_date as string | null) ?? null,
          admin_notes: (r.admin_notes as string | null) ?? null,
        };
      });

    return NextResponse.json({
      rows: staffOnly,
      isAdmin,
      actorId: caller.id,
      payFieldsAvailable,
    });
  } catch (err) {
    console.error('[STAFF_LIST_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.generic }, { status: 500 });
  }
}
