'use client';

import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { fmtKES } from '@/lib/utils';

export function ClearHeldBillDialog({
  open,
  label,
  total,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  label: string;
  total: number;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-held-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="clear-held-title" className="text-base font-bold text-foreground">
              Clear this held bill?
            </h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Clear this held bill for <span className="font-semibold text-foreground">{label}</span> ({fmtKES(total)})? This can&apos;t be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-muted-foreground disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[44px] rounded-xl border border-border bg-card px-4 text-sm font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            Keep bill
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Clearing...' : 'Clear bill'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ClearHeldBillButton({
  label,
  disabled,
  busy,
  onClick,
  disabledReason,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
  disabledReason?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={`Clear held bill ${label}`}
      title={disabled && disabledReason ? disabledReason : `Clear held bill ${label}`}
      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-card px-3 text-xs font-bold uppercase tracking-[0.04em] text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{busy ? 'Clearing...' : 'Clear'}</span>
    </button>
  );
}

export function useDelayedClearHeldBill(options: {
  onCommit: (orderId: string) => Promise<{ ok: boolean; error?: string }>;
  onOptimisticRemove: (orderId: string) => void;
  onRestore: (orderId: string) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  delayMs?: number;
}) {
  const { onCommit, onOptimisticRemove, onRestore, onSuccess, onError, delayMs = 5000 } = options;
  const [pending, setPending] = useState<{
    orderId: string;
    label: string;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function executeNow(orderId: string) {
    setBusyId(orderId);
    const result = await onCommit(orderId);
    setBusyId(null);
    if (result.ok) {
      onSuccess('Held bill cleared.');
    } else {
      onRestore(orderId);
      onError(result.error || "We couldn't clear this bill. Please try again.");
    }
  }

  function scheduleClear(orderId: string, label: string) {
    // If another clear was pending, commit it right away before scheduling the new one.
    if (pending) {
      clearTimeout(pending.timer);
      const prevId = pending.orderId;
      setPending(null);
      void executeNow(prevId);
    }
    onOptimisticRemove(orderId);
    const timer = setTimeout(() => {
      setPending((cur) => (cur?.orderId === orderId ? null : cur));
      void executeNow(orderId);
    }, delayMs);
    setPending({ orderId, label, timer });
  }

  function undoPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    const id = pending.orderId;
    setPending(null);
    onRestore(id);
  }

  return {
    pendingUndo: pending ? { orderId: pending.orderId, label: pending.label } : null,
    busyId,
    scheduleClear,
    undoPending,
  };
}
