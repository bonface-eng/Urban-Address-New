'use client';

import { useRef, useState } from 'react';
import { Image as ImageIcon, RefreshCcw, Trash2, Upload } from 'lucide-react';
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_BYTES } from '@/lib/inventory-validation';
import { MESSAGES } from '@/lib/messages';

interface Props {
  unit: string;
  value: string | null;
  onChange: (nextUrl: string | null) => void;
  disabled?: boolean;
}

/** Resizes large images client-side via canvas (max 1200px edge) with zero dependencies. */
async function resizeImageIfNeeded(file: File): Promise<File> {
  const maxDim = 1200;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    if (scale >= 1 && file.size <= MAX_IMAGE_BYTES) {
      bitmap.close();
      return file;
    }
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const targetMime = file.type === 'image/png' ? 'image/webp' : file.type;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), targetMime, 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    const ext = targetMime === 'image/webp' ? 'webp' : targetMime === 'image/png' ? 'png' : 'jpg';
    const nextName = file.name.replace(/\.[^.]+$/, '') + `.${ext}`;
    return new File([blob], nextName, { type: targetMime });
  } catch {
    return file;
  }
}

export function InventoryImageUpload({ unit, value, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleFile(rawFile?: File) {
    if (!rawFile || uploading || disabled) return;
    setError(null);
    setNotice(null);

    if (!ALLOWED_IMAGE_MIMES.has(rawFile.type)) {
      setError(MESSAGES.imageBadType);
      return;
    }
    if (rawFile.size > MAX_IMAGE_BYTES) {
      // Allow a quick resize attempt only up to 5 MB; still reject clearly if > 2 MB after resize.
      const resized = await resizeImageIfNeeded(rawFile);
      if (resized.size > MAX_IMAGE_BYTES) {
        setError(MESSAGES.imageTooLarge);
        return;
      }
      await uploadPrepared(resized);
      return;
    }

    const prepared = await resizeImageIfNeeded(rawFile);
    await uploadPrepared(prepared);
  }

  async function uploadPrepared(file: File) {
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      setError(MESSAGES.imageTooLarge);
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('unit', unit);

      const res = await fetch('/api/admin/inventory/upload-image', {
        method: 'POST',
        body: formData,
      });
      const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !body?.url) {
        setError(body?.error || MESSAGES.imageUploadUnavailable);
        return;
      }
      setImgFailed(false);
      onChange(body.url);
      setNotice('Image ready. Click Save Changes to apply.');
    } catch {
      setError(MESSAGES.network);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Product Image</span>
        <span className="text-[11px] text-muted-foreground">JPG, PNG, or WebP · Max 2 MB</span>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background p-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-card">
          {value && !imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Product preview"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain"
            />
          ) : (
            <ImageIcon className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            className="sr-only"
            disabled={uploading || disabled}
            aria-label="Choose product image"
          />
          <button
            type="button"
            disabled={uploading || disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-accent/40 bg-card px-4 text-xs font-bold uppercase tracking-wider text-primary hover:bg-accent/20 disabled:opacity-50"
          >
            {uploading ? <RefreshCcw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? 'Uploading…' : value ? 'Replace Image' : 'Upload Image'}
          </button>
          {value && (
            <button
              type="button"
              disabled={uploading || disabled}
              onClick={() => {
                onChange(null);
                setImgFailed(false);
                setNotice('Image removed. Click Save Changes to apply.');
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-accent/40 bg-accent/20 px-3 py-2 text-xs font-medium text-primary">
          {notice}
        </p>
      )}
    </div>
  );
}
