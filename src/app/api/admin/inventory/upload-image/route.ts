import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import {
  ALLOWED_IMAGE_MIMES,
  hasValidImageMagicBytes,
  MAX_IMAGE_BYTES,
  sanitiseStorageKey,
  STORAGE_BUCKET,
} from '@/lib/inventory-validation';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller('inventory_edit');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase } = auth;

    const formData = await request.formData();
    const file = formData.get('file');
    const unit = String(formData.get('unit') || 'STORE').trim().toUpperCase();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: MESSAGES.imageBadType }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      return NextResponse.json({ error: MESSAGES.imageBadType }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: MESSAGES.imageTooLarge }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasValidImageMagicBytes(bytes, file.type)) {
      return NextResponse.json({ error: MESSAGES.imageBadType }, { status: 400 });
    }

    const suffix = `${Date.now()}-${randomBytes(4).toString('hex')}`;
    const key = sanitiseStorageKey(file.name, unit, file.type, suffix);

    const { error: uploadErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(key, bytes, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      console.error('[INVENTORY_UPLOAD_ERR]', uploadErr.message);
      return NextResponse.json({ error: MESSAGES.imageUploadUnavailable }, { status: 503 });
    }

    const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(key);
    if (!pub?.publicUrl) {
      return NextResponse.json({ error: MESSAGES.imageUploadUnavailable }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message: MESSAGES.imageUploaded, url: pub.publicUrl, path: key });
  } catch (err) {
    console.error('[INVENTORY_UPLOAD_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.imageUploadUnavailable }, { status: 500 });
  }
}
