/**
 * Pure validation & sanitisation helpers for Inventory edits, stock adjustments,
 * and image uploads. Zero external dependencies.
 */

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_UNITS = new Set(['STORE', 'LOUNGE', 'CARWASH']);

export const REDUCTION_REASONS = [
  'Damaged',
  'Expired',
  'Correction',
  'Shrinkage / Lost',
  'Internal Use',
  'Returned to Supplier',
] as const;

export const STORAGE_BUCKET = 'public-assets';

export function extForMime(mime: string): 'jpg' | 'png' | 'webp' | null {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return null;
}

/** Validates real file header bytes so renamed files cannot spoof image MIME types. */
export function hasValidImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mime === 'image/webp') {
    // RIFF....WEBP
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  return false;
}

export function sanitiseStorageKey(rawName: string, unit: string, mime: string, uniqueSuffix: string): string {
  const ext = extForMime(mime) || 'jpg';
  const safeUnit = ALLOWED_UNITS.has(unit.toUpperCase()) ? unit.toLowerCase() : 'store';
  const base = String(rawName || 'product')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'product';
  const safeSuffix = String(uniqueSuffix).replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || String(Date.now());
  return `products/${safeUnit}/${base}-${safeSuffix}.${ext}`;
}

export function extractStoragePathFromPublicUrl(url: string | null | undefined, bucket = STORAGE_BUCKET): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const path = url.slice(idx + marker.length).split('?')[0];
  return path ? decodeURIComponent(path) : null;
}

export interface ProductUpdateInput {
  id: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  cost_price: number | null;
  min_stock: number;
  stock_level?: number;
  barcode: string | null;
  archived: boolean;
  image_url: string | null;
}

export function validateProductUpdate(raw: Record<string, unknown>): {
  ok: true;
  data: ProductUpdateInput;
} | {
  ok: false;
  error: string;
} {
  const id = String(raw.id || '').trim();
  const name = String(raw.name || '').trim();
  const category = String(raw.category || '').trim() || 'Other';
  const unit = String(raw.unit || '').trim().toUpperCase();
  const price = Number(raw.price);
  const costRaw = raw.cost_price;
  const cost_price = costRaw === null || costRaw === undefined || costRaw === '' ? null : Number(costRaw);
  const min_stock = raw.min_stock === null || raw.min_stock === undefined || raw.min_stock === '' ? 0 : Number(raw.min_stock);
  const stock_level = raw.stock_level === null || raw.stock_level === undefined || raw.stock_level === '' ? undefined : Number(raw.stock_level);
  const barcode = String(raw.barcode || '').trim() || null;
  const archived = Boolean(raw.archived);
  const image_url = String(raw.image_url || '').trim() || null;

  if (!id) return { ok: false, error: 'Missing product reference.' };
  if (!name || name.length > 160) return { ok: false, error: 'Enter a product name (up to 160 characters).' };
  if (!ALLOWED_UNITS.has(unit)) return { ok: false, error: 'Choose Lounge, Store, or Car Wash.' };
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) {
    return { ok: false, error: 'Enter a valid selling price (0 or higher).' };
  }
  if (cost_price !== null && (!Number.isFinite(cost_price) || cost_price < 0 || cost_price > 10_000_000)) {
    return { ok: false, error: 'Enter a valid cost price (0 or higher).' };
  }
  if (!Number.isFinite(min_stock) || min_stock < 0 || min_stock > 1_000_000) {
    return { ok: false, error: 'Enter a valid minimum stock level (0 or higher).' };
  }
  if (unit === 'CARWASH' && stock_level !== undefined) {
    return { ok: false, error: 'Car Wash services do not use stock quantities.' };
  }
  if (stock_level !== undefined && (!Number.isFinite(stock_level) || stock_level < 0 || stock_level > 1_000_000)) {
    return { ok: false, error: 'Enter a valid stock quantity between 0 and 1,000,000.' };
  }
  if (image_url && !/^(\/|https?:\/\/)/i.test(image_url)) {
    return { ok: false, error: 'Choose a valid product image.' };
  }

  return {
    ok: true,
    data: { id, name, category, unit, price, cost_price, min_stock, ...(stock_level !== undefined ? { stock_level } : {}), barcode, archived, image_url },
  };
}

export function validateStockAdjustment(input: {
  currentStock: number;
  delta: number;
  reason?: string | null;
}): { ok: true; newStock: number; reason: string } | { ok: false; error: string } {
  const current = Number.isFinite(input.currentStock) ? input.currentStock : 0;
  const delta = Number(input.delta);
  const reason = String(input.reason || '').trim();

  if (!Number.isFinite(delta) || delta === 0) {
    return { ok: false, error: 'Enter a non-zero quantity to adjust.' };
  }
  if (Math.abs(delta) > 100_000) {
    return { ok: false, error: 'That stock adjustment is too large. Check the quantity.' };
  }
  if (delta < 0 && !reason) {
    return { ok: false, error: 'Please select or enter a reason for reducing stock.' };
  }
  const newStock = Math.round((current + delta) * 100) / 100;
  if (newStock < 0) {
    return { ok: false, error: `Stock can't go below zero. Current stock is ${current}.` };
  }
  return { ok: true, newStock, reason: reason || 'Restock / adjustment' };
}

export function buildInventoryCsv(rows: Array<{
  name: string;
  category: string | null;
  unit: string | null;
  barcode: string | null;
  price: number | null;
  cost_price: number | null;
  stock_level: number | null;
  min_stock: number | null;
  archived: boolean | null;
}>): string {
  const header = ['Name', 'Category', 'Station', 'Barcode', 'Selling Price (KES)', 'Cost Price (KES)', 'In Stock', 'Reorder Level', 'Status'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((r) => [
    r.name,
    r.category || '',
    r.unit || '',
    r.barcode || '',
    r.price ?? '',
    r.cost_price ?? '',
    r.unit === 'CARWASH' ? 'Unlimited' : (r.stock_level ?? 0),
    r.unit === 'CARWASH' ? '' : (r.min_stock ?? 0),
    r.archived ? 'Archived' : 'Active',
  ]);
  return [header, ...body].map((row) => row.map(esc).join(',')).join('\n');
}
