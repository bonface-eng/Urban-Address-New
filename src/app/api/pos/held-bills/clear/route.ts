import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/server-permissions';
import { evaluateClearHeldBill, isHeldUnpaidOrder } from '@/lib/held-bills';
import { canAccess, isAccountActive } from '@/lib/permissions';
import { friendlyError, MESSAGES } from '@/lib/messages';

export async function POST(req: Request) {
  const auth = await requirePermission('held_bills_clear');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { orderId?: unknown; reason?: unknown } = {};
  try {
    body = (await req.json()) as { orderId?: unknown; reason?: unknown };
  } catch {
    return NextResponse.json({ error: MESSAGES.heldBillClearFailed }, { status: 400 });
  }

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : null;

  if (!orderId) {
    return NextResponse.json({ error: MESSAGES.heldBillClearFailed }, { status: 400 });
  }

  const { supabase, caller } = auth;

  // Load the current order to enforce unpaid-only and role/station/ownership guards server-side
  const { data: order, error: loadErr } = await supabase
    .from('orders')
    .select('id, type, status, payment_status, paid_at, payment_ref, payment_receipt, cashier_id, plate_number, total, inventory_synced')
    .eq('id', orderId)
    .maybeSingle();

  if (loadErr) {
    return NextResponse.json(
      { error: friendlyError(loadErr, MESSAGES.heldBillClearFailed, 'CLEAR_HELD_LOAD') },
      { status: 500 },
    );
  }

  if (!order) {
    return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
  }

  if (!isHeldUnpaidOrder(order)) {
    return NextResponse.json({ error: MESSAGES.heldBillAlreadyPaid }, { status: 409 });
  }

  if (order.inventory_synced === true) {
    return NextResponse.json(
      { error: "This bill already affected stock and can't be cleared automatically." },
      { status: 409 },
    );
  }

  const decision = evaluateClearHeldBill(
    {
      userId: caller.id,
      role: caller.subject.role,
      isSuperAdmin: caller.subject.isSuperAdmin,
      isActive: isAccountActive(caller.subject),
      hasClearPermission: canAccess(caller.subject, 'held_bills_clear', caller.roleMatrix),
      assignedUnits: caller.subject.assignedUnits,
    },
    order,
  );
  if (!decision.allowed) {
    return NextResponse.json({ error: MESSAGES.heldBillClearDenied }, { status: 403 });
  }

  // Call the atomic SECURITY DEFINER RPC (keeps direct DELETE revoked from browser clients)
  const { data: rpcData, error: rpcErr } = await supabase.rpc('clear_held_bill', {
    p_order_id: orderId,
    p_reason: reason || 'Cleared from POS',
  });

  if (rpcErr) {
    const raw = String(rpcErr.message || '').toLowerCase();
    const code = String(rpcErr.code || '');
    // Graceful degradation when migration 20261219000012 has not been applied yet
    if (code === 'PGRST202' || code === '42883' || raw.includes('could not find the function')) {
      console.error('[CLEAR_HELD_RPC_MISSING]', { code, message: rpcErr.message });
      return NextResponse.json({ error: MESSAGES.heldBillClearPendingSetup }, { status: 503 });
    }
    if (code === '42501') {
      return NextResponse.json({ error: MESSAGES.heldBillClearDenied }, { status: 403 });
    }
    if (code === '22023') {
      return NextResponse.json({ error: MESSAGES.heldBillAlreadyPaid }, { status: 409 });
    }
    return NextResponse.json(
      { error: friendlyError(rpcErr, MESSAGES.heldBillClearFailed, 'CLEAR_HELD_RPC') },
      { status: 500 },
    );
  }

  const result = (rpcData || {}) as { ok?: boolean; deleted?: number; code?: string };
  if (!result.ok || Number(result.deleted || 0) !== 1) {
    if (result.code === 'NOT_FOUND') {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
    }
    return NextResponse.json({ error: MESSAGES.heldBillClearFailed }, { status: 409 });
  }

  revalidatePath('/pos/carwash');
  revalidatePath('/pos/lounge');
  revalidatePath('/pos/store');
  revalidatePath('/sales');
  revalidatePath('/dashboard');
  revalidatePath('/kds');

  return NextResponse.json({ ok: true, orderId, message: MESSAGES.heldBillCleared });
}
