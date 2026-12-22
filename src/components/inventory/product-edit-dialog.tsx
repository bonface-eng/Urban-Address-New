'use client';

import { useEffect, useState } from 'react';
import { RefreshCcw, X } from 'lucide-react';
import { InventoryImageUpload } from './inventory-image-upload';
import { MESSAGES } from '@/lib/messages';

export interface EditableInventoryItem {
  id: string;
  name: string;
  category: string | null;
  price: number | null;
  cost_price: number | null;
  stock_level: number | null;
  min_stock: number | null;
  unit: string | null;
  department: string | null;
  barcode: string | null;
  track_stock: boolean | null;
  archived: boolean | null;
  service_type: string | null;
  image_url: string | null;
}

interface Props {
  open: boolean;
  item: EditableInventoryItem | null;
  onClose: () => void;
  onSaved: (updated: EditableInventoryItem) => void;
}

export function ProductEditDialog({ open, item, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('STORE');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [minStock, setMinStock] = useState('0');
  const [barcode, setBarcode] = useState('');
  const [archived, setArchived] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setName(item.name || '');
    setCategory(item.category || '');
    setUnit(String(item.unit || 'STORE').toUpperCase());
    setPrice(item.price != null ? String(item.price) : '0');
    setCostPrice(item.cost_price != null ? String(item.cost_price) : '');
    setMinStock(item.min_stock != null ? String(item.min_stock) : '0');
    setBarcode(item.barcode || '');
    setArchived(Boolean(item.archived));
    setImageUrl(item.image_url || null);
    setError(null);
  }, [item]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open || !item) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!item || saving) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/inventory/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          name: name.trim(),
          category: category.trim(),
          unit,
          price: Number(price),
          cost_price: costPrice.trim() === '' ? null : Number(costPrice),
          min_stock: Number(minStock || 0),
          barcode: barcode.trim() || null,
          archived,
          image_url: imageUrl,
        }),
      });
      const body = (await res.json().catch(() => null)) as { item?: EditableInventoryItem; error?: string } | null;
      if (!res.ok || !body?.item) {
        setError(body?.error || MESSAGES.saveFailed);
        return;
      }
      onSaved(body.item);
    } catch {
      setError(MESSAGES.network);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${item.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex h-[100dvh] w-full flex-col bg-card shadow-2xl sm:h-auto sm:max-h-[92vh] sm:max-w-xl sm:rounded-2xl sm:border sm:border-accent/40">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-foreground">Edit Product</h3>
            <p className="truncate text-xs text-muted-foreground">{item.name}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close edit product dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <InventoryImageUpload
              unit={unit}
              value={imageUrl}
              onChange={setImageUrl}
              disabled={saving}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-muted-foreground sm:col-span-2">
                Product / Service Name
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                />
              </label>

              <label className="block text-xs font-semibold text-muted-foreground">
                Category
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Drinks, Accessories, Wash"
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                />
              </label>

              <label className="block text-xs font-semibold text-muted-foreground">
                Station
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus:border-primary"
                >
                  <option value="STORE">Retail Shop</option>
                  <option value="LOUNGE">Lounge</option>
                  <option value="CARWASH">Car Wash</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-muted-foreground">
                Selling Price (KES)
                <input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm tabular-nums outline-none focus:border-primary"
                />
              </label>

              <label className="block text-xs font-semibold text-muted-foreground">
                Cost Price (KES)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm tabular-nums outline-none focus:border-primary"
                />
              </label>

              <label className="block text-xs font-semibold text-muted-foreground">
                Barcode / SKU
                <input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
                />
              </label>

              {unit !== 'CARWASH' && (
                <label className="block text-xs font-semibold text-muted-foreground">
                  Reorder Level (Min Stock)
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm tabular-nums outline-none focus:border-primary"
                  />
                </label>
              )}
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
                className="h-4 w-4 accent-[#FF6A00]"
              />
              <span>Archived (hidden from POS checkout)</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-card px-5 py-3.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-border bg-card px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {saving && <RefreshCcw className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
