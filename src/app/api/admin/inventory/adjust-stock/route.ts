import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import { validateStockAdjustment } from '@/lib/inventory-validation';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller('stock_adjust');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;

    const body = (await request.json().catch(() => null)) as {
      id?: string;
      delta?: number;
      reason?: string;
    } | null;

    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 400 });
    }

    const { data: current, error: fetchErr } = await supabase
      .from('inventory')
      .select('id, name, unit, stock_level, track_stock')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !current) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
    }
    if (String(current.unit || '').toUpperCase() === 'CARWASH') {
      return NextResponse.json({ error: 'Car wash services do not use stock counts.' }, { status: 400 });
    }

    const oldStock = Number(current.stock_level ?? 0);
    const delta = Number(body?.delta);
    const check = validateStockAdjustment({
      currentStock: oldStock,
      delta,
      reason: body?.reason,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    // Try atomic concurrent-safe RPC first; fall back cleanly if RPC hasn't been migrated yet.
    let finalStock: number | null = null;
    const { data: rpcRes, error: rpcErr } = await supabase.rpc('adjust_inventory_stock', {
      p_product_id: id,
      p_delta: delta,
      p_reason: check.reason,
      p_actor_email: caller.email,
    });

    if (!rpcErr && rpcRes && typeof rpcRes === 'object' && 'new_stock' in rpcRes) {
      finalStock = Number((rpcRes as { new_stock: number }).new_stock);
    } else {
      if (rpcErr && /STOCK_BELOW_ZERO/i.test(rpcErr.message)) {
        return NextResponse.json({ error: `Stock can't go below zero. Current stock is ${oldStock}.` }, { status: 400 });
      }
      const { data: updated, error: updErr } = await supabase
        .from('inventory')
        .update({
          stock_level: check.newStock,
          updated_at: new Date().toISOString(),
          updated_at_ms: Date.now(),
          updated_by: caller.email,
        })
        .eq('id', id)
        .select('id, stock_level')
        .single();

      if (updErr) {
        console.error('[INVENTORY_STOCK_UPDATE_ERR]', updErr.message);
        return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
      }
      finalStock = Number(updated?.stock_level ?? check.newStock);

      // Record movement in inventory_stock_change; degrade cleanly if optional reason/delta columns aren't migrated yet.
      const { error: moveErr } = await supabase.from('inventory_stock_change').insert({
        product_id: id,
        old_stock: oldStock,
        new_stock: finalStock,
        delta,
        reason: check.reason,
        changed_by: caller.email,
      });
      if (moveErr) {
        console.warn('[STOCK_CHANGE_WITH_REASON_WARN]', moveErr.message);
        await supabase.from('inventory_stock_change').insert({
          product_id: id,
          old_stock: oldStock,
          new_stock: finalStock,
          changed_by: caller.email,
        });
      }
    }

    // Best-effort audit entry
    const { error: logErr } = await supabase.from('admin_action_log').insert({
      actor_id: caller.id,
      actor_email: caller.email,
      action: 'STOCK_ADJUSTMENT',
      target_type: 'inventory',
      target_id: id,
      snapshot: {
        name: current.name,
        old_stock: oldStock,
        new_stock: finalStock,
        delta,
        reason: check.reason,
        actor_role: caller.role,
      },
    });
    if (logErr) console.warn('[STOCK_AUDIT_WARN]', logErr.message);

    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    revalidatePath('/pos/store');
    revalidatePath('/pos/lounge');

    return NextResponse.json({
      ok: true,
      message: MESSAGES.syncedLive,
      stock_level: finalStock,
    });
  } catch (err) {
    console.error('[INVENTORY_STOCK_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
  }
}
