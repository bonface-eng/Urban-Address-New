import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import {
  extractStoragePathFromPublicUrl,
  STORAGE_BUCKET,
  validateProductUpdate,
} from '@/lib/inventory-validation';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller('inventory_edit');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 400 });
    }

    const parsed = validateProductUpdate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const next = parsed.data;

    const { data: before, error: fetchErr } = await supabase
      .from('inventory')
      .select('id, name, category, unit, price, cost_price, stock_level, min_stock, barcode, archived, image_url')
      .eq('id', next.id)
      .maybeSingle();

    if (fetchErr || !before) {
      return NextResponse.json({ error: MESSAGES.notFound }, { status: 404 });
    }

    const { data: updated, error: updErr } = await supabase
      .from('inventory')
      .update({
        name: next.name,
        category: next.category,
        unit: next.unit,
        price: next.price,
        cost_price: next.cost_price,
        min_stock: next.min_stock,
        ...(next.unit !== 'CARWASH' && next.stock_level !== undefined ? { stock_level: next.stock_level } : {}),
        barcode: next.barcode,
        archived: next.archived,
        image_url: next.image_url,
        updated_at: new Date().toISOString(),
        updated_at_ms: Date.now(),
        updated_by: caller.email,
      })
      .eq('id', next.id)
      .select('id,name,category,price,cost_price,stock_level,min_stock,unit,department,barcode,track_stock,archived,is_active,service_type,image_url')
      .single();

    if (updErr) {
      console.error('[INVENTORY_UPDATE_ERR]', updErr.message);
      return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
    }

    // Keep the stock movement history aligned when an admin edits the quantity directly.
    const previousStock = Number(before.stock_level ?? 0);
    const savedStock = Number(updated.stock_level ?? previousStock);
    if (next.unit !== 'CARWASH' && next.stock_level !== undefined && savedStock !== previousStock) {
      const movement = {
        product_id: next.id,
        old_stock: previousStock,
        new_stock: savedStock,
        delta: savedStock - previousStock,
        reason: 'Quantity set via Edit Product',
        changed_by: caller.email,
      };
      const { error: movementErr } = await supabase.from('inventory_stock_change').insert(movement);
      if (movementErr) {
        console.warn('[INVENTORY_EDIT_STOCK_HISTORY_WARN]', movementErr.message);
        const { error: fallbackErr } = await supabase.from('inventory_stock_change').insert({
          product_id: next.id,
          old_stock: previousStock,
          new_stock: savedStock,
          changed_by: caller.email,
        });
        if (fallbackErr) console.warn('[INVENTORY_EDIT_STOCK_HISTORY_FALLBACK_WARN]', fallbackErr.message);
      }
    }

    // Delete old storage image ONLY AFTER product row update succeeds.
    if (before.image_url && before.image_url !== next.image_url) {
      const oldPath = extractStoragePathFromPublicUrl(before.image_url, STORAGE_BUCKET);
      if (oldPath) {
        const { error: rmErr } = await supabase.storage.from(STORAGE_BUCKET).remove([oldPath]);
        if (rmErr) console.warn('[INVENTORY_OLD_IMAGE_DELETE_WARN]', rmErr.message);
      }
    }

    // Best-effort audit entry (never breaks save if audit table/policy pending).
    const { error: logErr } = await supabase.from('admin_action_log').insert({
      actor_id: caller.id,
      actor_email: caller.email,
      action: 'INVENTORY_UPDATE',
      target_type: 'inventory',
      target_id: next.id,
      snapshot: { before, after: next, actor_role: caller.role },
    });
    if (logErr) console.warn('[INVENTORY_AUDIT_WARN]', logErr.message);

    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    revalidatePath('/pos/store');
    revalidatePath('/pos/lounge');
    revalidatePath('/pos/carwash');

    return NextResponse.json({ ok: true, message: MESSAGES.syncedLive, item: updated });
  } catch (err) {
    console.error('[INVENTORY_UPDATE_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.saveFailed }, { status: 500 });
  }
}
