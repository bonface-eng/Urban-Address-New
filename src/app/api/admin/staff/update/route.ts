import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import {
  ADMIN_PROTECTION_ROLES,
  buildChangeSummary,
  checkAdminSafety,
  validateStaffEdit,
} from '@/lib/staff-validation';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 400 });
    }

    const parsed = validateStaffEdit(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const next = parsed.data;

    // Only a Super Admin can grant or modify SUPER_ADMIN role.
    const { data: target, error: targetErr } = await supabase
      .from('profiles')
      .select('id, display_name, email, role, status, approval_status, disabled, phone_number, assigned_units')
      .eq('id', next.id)
      .maybeSingle();

    if (targetErr || !target) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
    }

    if (
      (next.role === 'SUPER_ADMIN' || String(target.role || '').toUpperCase() === 'SUPER_ADMIN') &&
      !caller.isSuperAdmin
    ) {
      return NextResponse.json({ error: 'Only a Super Admin can change Super Admin access.' }, { status: 403 });
    }

    // Count active admins/super admins for last-admin guard.
    const { data: activeAdmins } = await supabase
      .from('profiles')
      .select('id, role, disabled, status')
      .in('role', Array.from(ADMIN_PROTECTION_ROLES))
      .limit(100);

    const activeAdminCount = (activeAdmins || []).filter(
      (a) => a.disabled !== true && !['suspended', 'deactivated', 'deleted'].includes(String(a.status || '').toLowerCase()),
    ).length;

    const safety = checkAdminSafety({
      actorId: caller.id,
      targetId: next.id,
      targetCurrentRole: String(target.role || ''),
      targetCurrentlyDisabled: Boolean(target.disabled),
      nextRole: next.role,
      nextStatus: next.account_status,
      activeAdminCount,
    });
    if (!safety.ok) {
      return NextResponse.json({ error: safety.error }, { status: 400 });
    }

    const disabled = next.account_status === 'suspended' || next.account_status === 'rejected';
    const approval_status =
      next.account_status === 'pending'
        ? 'pending'
        : next.account_status === 'rejected'
          ? 'rejected'
          : 'approved';

    const corePatch: Record<string, unknown> = {
      display_name: next.display_name,
      phone_number: next.phone_number,
      role: next.role,
      status: next.account_status,
      approval_status,
      disabled,
      assigned_units: next.assigned_units,
      updated_at: new Date().toISOString(),
      updated_at_ms: Date.now(),
    };

    const fullPatch: Record<string, unknown> = {
      ...corePatch,
      base_salary: next.base_salary ?? 0,
      pay_frequency: next.pay_frequency,
      pay_currency: 'KES',
      commission_rate_override: next.commission_rate_override,
      start_date: next.start_date,
      admin_notes: next.admin_notes,
    };

    let { error: updErr } = await supabase.from('profiles').update(fullPatch).eq('id', next.id);
    let payFieldsSkipped = false;

    // Graceful degradation if optional pay columns haven't been migrated yet.
    if (updErr && (updErr.code === '42703' || /column .* does not exist/i.test(updErr.message))) {
      payFieldsSkipped = true;
      const retry = await supabase.from('profiles').update(corePatch).eq('id', next.id);
      updErr = retry.error;
    }

    if (updErr) {
      console.error('[STAFF_UPDATE_ERR]', updErr.message);
      return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
    }

    const changes = buildChangeSummary(
      target as unknown as Record<string, unknown>,
      next as unknown as Record<string, unknown>,
    );

    const { error: logErr } = await supabase.from('admin_action_log').insert({
      actor_id: caller.id,
      actor_email: caller.email,
      action: 'STAFF_UPDATE',
      target_type: 'profiles',
      target_id: next.id,
      snapshot: {
        actor_role: caller.role,
        target_email: target.email,
        changes,
        before: target,
        after: payFieldsSkipped ? corePatch : fullPatch,
      },
    });
    if (logErr) console.warn('[STAFF_AUDIT_WARN]', logErr.message);

    revalidatePath('/staff');
    revalidatePath('/commissions');
    revalidatePath('/dashboard');

    return NextResponse.json({
      ok: true,
      message: payFieldsSkipped
        ? 'Team member details saved. Pay settings will be available once enabled.'
        : MESSAGES.syncedLive,
      payFieldsSkipped,
    });
  } catch (err) {
    console.error('[STAFF_UPDATE_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
  }
}
