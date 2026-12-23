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
      className="app-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Adjust stock for ${itemName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="app-modal-panel w-full max-w-md rounded-2xl border border-white/70 bg-white shadow-[0_28px_90px_-24px_rgba(15,23,42,0.42)]">
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-zinc-900">Adjust Stock</h3>
            <p className="truncate text-xs text-zinc-500">{itemName}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close stock adjustment dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-[#FFF7ED]"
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
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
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
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              − Reduce Stock
            </button>
          </div>

          <label className="block text-xs font-semibold text-zinc-700">
            Quantity
            <input
              type="number"
              min={1}
              step="any"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm font-bold tabular-nums outline-none focus:border-[#FF6A00]"
            />
          </label>

          {direction === 'REDUCE' && (
            <label className="block text-xs font-semibold text-zinc-700">
              Reason (required)
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
              >
                {REDUCTION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-zinc-700">
            Note (optional)
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={direction === 'ADD' ? 'e.g. Supplier delivery' : 'Additional detail'}
              className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
            />
          </label>

          <div className="flex items-center justify-between rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] px-4 py-3 text-xs">
            <span className="text-zinc-600">Current: <strong className="tabular-nums text-zinc-900">{currentStock}</strong></span>
            <span className={`font-bold tabular-nums ${projected < 0 ? 'text-red-600' : 'text-[#C2410C]'}`}>
              New Stock: {projected}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || projected < 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C] disabled:opacity-50"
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
