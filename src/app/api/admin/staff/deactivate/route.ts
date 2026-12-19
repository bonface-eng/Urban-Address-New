import { NextRequest, NextResponse } from 'next/server';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import { ADMIN_PROTECTION_ROLES, checkAdminSafety } from '@/lib/staff-validation';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;

    const body = (await request.json().catch(() => null)) as {
      id?: string;
      mode?: 'DEACTIVATE' | 'DELETE';
      reason?: string;
    } | null;

    const targetId = String(body?.id || '').trim();
    const mode = body?.mode === 'DELETE' ? 'DELETE' : 'DEACTIVATE';
    const reason = String(body?.reason || '').trim().slice(0, 500);
    if (!targetId) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 400 });
    }

    const { data: target, error: targetErr } = await supabase
      .from('profiles')
      .select('id, uid, display_name, email, role, disabled, status')
      .eq('id', targetId)
      .maybeSingle();

    if (targetErr || !target) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
    }

    if (String(target.role || '').toUpperCase() === 'SUPER_ADMIN' && !caller.isSuperAdmin) {
      return NextResponse.json({ error: 'Only a Super Admin can deactivate a Super Admin.' }, { status: 403 });
    }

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
      targetId,
      targetCurrentRole: String(target.role || ''),
      targetCurrentlyDisabled: Boolean(target.disabled),
      nextRole: String(target.role || ''),
      nextStatus: 'suspended',
      activeAdminCount,
    });
    if (!safety.ok) {
      return NextResponse.json({ error: safety.error }, { status: 400 });
    }

    // Check linked business records before ever permitting removal
    const ids = Array.from(new Set([target.id, target.uid].filter(Boolean).map(String)));
    const [jobsCountRes, commCountRes, ordCountRes] = await Promise.all([
      supabase.from('carwash_jobs').select('id', { count: 'exact', head: true }).in('attendant_id', ids),
      supabase.from('carwash_commission_ledger').select('id', { count: 'exact', head: true }).in('attendant_id', ids),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('cashier_name', target.display_name || ''),
    ]);

    const linkedRecords =
      (jobsCountRes.count ?? 0) + (commCountRes.count ?? 0) + (ordCountRes.count ?? 0);

    if (mode === 'DELETE' && linkedRecords > 0) {
      return NextResponse.json(
        {
          error: `This person has ${linkedRecords} linked sales or job records and can't be removed. Use Deactivate instead to keep history accurate.`,
          linkedRecords,
          mustDeactivate: true,
        },
        { status: 409 },
      );
    }

    if (mode === 'DELETE') {
      const { error: delErr } = await supabase.from('profiles').delete().eq('id', targetId);
      if (delErr) {
        console.error('[STAFF_DELETE_ERR]', delErr.message);
        return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
      }
      await supabase.from('admin_action_log').insert({
        actor_id: caller.id,
        actor_email: caller.email,
        action: 'STAFF_DELETE',
        target_type: 'profiles',
        target_id: targetId,
        snapshot: { target_email: target.email, target_name: target.display_name, reason, actor_role: caller.role },
      });
      return NextResponse.json({ ok: true, message: 'Team member removed.' });
    }

    const { error: updErr } = await supabase
      .from('profiles')
      .update({
        disabled: true,
        status: 'suspended',
        updated_at: new Date().toISOString(),
        updated_at_ms: Date.now(),
      })
      .eq('id', targetId);

    if (updErr) {
      console.error('[STAFF_DEACTIVATE_ERR]', updErr.message);
      return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
    }

    await supabase.from('admin_action_log').insert({
      actor_id: caller.id,
      actor_email: caller.email,
      action: 'STAFF_DEACTIVATE',
      target_type: 'profiles',
      target_id: targetId,
      snapshot: {
        target_email: target.email,
        target_name: target.display_name,
        linkedRecords,
        reason,
        actor_role: caller.role,
      },
    });

    return NextResponse.json({ ok: true, message: MESSAGES.staffDeactivated, linkedRecords });
  } catch (err) {
    console.error('[STAFF_DEACTIVATE_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
  }
}
