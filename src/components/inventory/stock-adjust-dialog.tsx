'use client';

import { useEffect, useState } from 'react';
import { RefreshCcw, X } from 'lucide-react';
import { REDUCTION_REASONS } from '@/lib/inventory-validation';
import { num } from '@/lib/utils';

interface Props {
  open: boolean;
  itemName: string;
  currentStock: number;
  initialDirection: 'ADD' | 'REDUCE';
  initialQty?: number;
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (delta: number, reason: string) => Promise<void>;
}

export function StockAdjustDialog({
  open,
  itemName,
  currentStock,
  initialDirection,
  initialQty = 1,
  saving = false,
  error,
  onClose,
  onConfirm,
}: Props) {
  const [direction, setDirection] = useState<'ADD' | 'REDUCE'>(initialDirection);
  const [qty, setQty] = useState(String(initialQty));
  const [reason, setReason] = useState<string>(REDUCTION_REASONS[0]);
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setDirection(initialDirection);
    setQty(String(initialQty));
    setReason(REDUCTION_REASONS[0]);
    setNote('');
    setLocalError(null);
  }, [initialDirection, initialQty, open]);

  if (!open) return null;

  const qtyNum = Math.abs(num(qty));
  const delta = direction === 'REDUCE' ? -qtyNum : qtyNum;
  const projected = Math.round((currentStock + delta) * 100) / 100;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setLocalError('Enter a quantity greater than zero.');
      return;
    }
    if (projected < 0) {
      setLocalError(`Stock can't go below zero. Current stock is ${currentStock}.`);
      return;
    }
    const finalReason =
      direction === 'REDUCE'
        ? [reason, note.trim()].filter(Boolean).join(' — ')
        : note.trim() || 'Restock / adjustment';
    if (direction === 'REDUCE' && !finalReason) {
      setLocalError('Please choose a reason for reducing stock.');
      return;
    }
    await onConfirm(delta, finalReason);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Adjust stock for ${itemName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-accent/40 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-foreground">Adjust Stock</h3>
            <p className="truncate text-xs text-muted-foreground">{itemName}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close stock adjustment dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {(localError || error) && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {localError || error}
            </div>
          )}

          <div role="group" aria-label="Adjustment type" className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={direction === 'ADD'}
              onClick={() => setDirection('ADD')}
              className={`min-h-[44px] rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                direction === 'ADD'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-border bg-card text-muted-foreground hover:bg-muted'
              }`}
            >
              + Add Stock
            </button>
            <button
              type="button"
              aria-pressed={direction === 'REDUCE'}
              onClick={() => setDirection('REDUCE')}
              className={`min-h-[44px] rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                direction === 'REDUCE'
                  ? 'bg-red-600 text-white'
                  : 'border border-border bg-card text-muted-foreground hover:bg-muted'
              }`}
            >
              − Reduce Stock
            </button>
          </div>

          <label className="block text-xs font-semibold text-muted-foreground">
            Quantity
            <input
              type="number"
              min={1}
              step="any"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm font-bold tabular-nums outline-none focus:border-primary"
            />
          </label>

          {direction === 'REDUCE' && (
            <label className="block text-xs font-semibold text-muted-foreground">
              Reason (required)
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus:border-primary"
              >
                {REDUCTION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-muted-foreground">
            Note (optional)
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={direction === 'ADD' ? 'e.g. Supplier delivery' : 'Additional detail'}
              className="mt-1 h-11 w-full rounded-xl border border-border px-3 text-sm outline-none focus:border-primary"
            />
          </label>

          <div className="flex items-center justify-between rounded-xl border border-accent/40 bg-secondary px-4 py-3 text-xs">
            <span className="text-muted-foreground">Current: <strong className="tabular-nums text-foreground">{currentStock}</strong></span>
            <span className={`font-bold tabular-nums ${projected < 0 ? 'text-red-600' : 'text-primary'}`}>
              New Stock: {projected}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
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
              disabled={saving || projected < 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {saving && <RefreshCcw className="h-4 w-4 animate-spin" />}
              {saving ? 'Updating…' : 'Confirm Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
