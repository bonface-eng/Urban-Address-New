'use client';

import { useEffect, useRef, useState } from 'react';
import { CreditCard, Minus, Plus, Trash2 } from 'lucide-react';
import { fmtKES, cn } from '@/lib/utils';
import type { CartLine } from '@/lib/pos';

export type CheckoutCartProps = {
  items: CartLine[];
  /** Final amount due (after discount/tax). */
  total: number;
  /** Optional subtotal shown when different from total (e.g. discount applied). */
  subtotal?: number;
  discount?: number;
  onQtyChange: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  /** Called when user confirms "Undo" after removing a line. If omitted, undo is not offered. */
  onUndoRemove?: (line: CartLine, index: number) => void;
  onClear: () => void;
  onHold?: () => void;
  onCheckout: () => void;
  /** Secondary action (e.g. KITCHEN). Hidden when not provided or showSecondary is false. */
  onSecondary?: () => void;
  secondaryLabel?: string;
  showSecondary?: boolean;
  holdLabel?: string;
  checkoutLabel?: string;
  holdDisabled?: boolean;
  checkoutDisabled?: boolean;
  secondaryDisabled?: boolean;
  holdLoading?: boolean;
  checkoutLoading?: boolean;
  secondaryLoading?: boolean;
  /** Reason shown when checkout is disabled (e.g. "Enter plate number to enable checkout"). */
  checkoutDisabledReason?: string;
  /** Reason shown when secondary action is disabled. */
  secondaryDisabledReason?: string;
  /** Optional extra content rendered between totals and action buttons (payment/discount inputs). */
  children?: React.ReactNode;
  /** Accessible label for the cart region. */
  ariaLabel?: string;
  className?: string;
};

type PendingRemoval = {
  line: CartLine;
  index: number;
  timer: ReturnType<typeof setTimeout>;
};

export function CheckoutCart({
  items,
  total,
  subtotal,
  discount,
  onQtyChange,
  onRemove,
  onUndoRemove,
  onClear,
  onHold,
  onCheckout,
  onSecondary,
  secondaryLabel = 'KITCHEN',
  showSecondary = false,
  holdLabel = 'HOLD',
  checkoutLabel = 'CHECKOUT',
  holdDisabled,
  checkoutDisabled,
  secondaryDisabled,
  holdLoading,
  checkoutLoading,
  secondaryLoading,
  checkoutDisabledReason,
  secondaryDisabledReason,
  children,
  ariaLabel = 'Checkout cart',
  className,
}: CheckoutCartProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);

  // Reset clear-confirm after a short window.
  useEffect(() => {
    if (!confirmClear) return;
    clearTimerRef.current = setTimeout(() => setConfirmClear(false), 4000);
    return () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, [confirmClear]);

  // Clear pending removal timer on unmount.
  useEffect(() => {
    return () => {
      if (pendingRemoval?.timer) clearTimeout(pendingRemoval.timer);
    };
  }, [pendingRemoval]);

  const hasItems = items.length > 0;
  const isBusy = !!(holdLoading || checkoutLoading || secondaryLoading);

  function handleClearClick() {
    if (!hasItems || isBusy) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    if (pendingRemoval) {
      clearTimeout(pendingRemoval.timer);
      setPendingRemoval(null);
    }
    onClear();
  }

  function handleRemove(line: CartLine, index: number) {
    if (isBusy) return;
    // Commit any previous pending removal immediately.
    if (pendingRemoval) {
      clearTimeout(pendingRemoval.timer);
      setPendingRemoval(null);
    }
    onRemove(line.productId);
    if (onUndoRemove) {
      const timer = setTimeout(() => {
        setPendingRemoval((current) => (current?.line.productId === line.productId ? null : current));
      }, 5000);
      setPendingRemoval({ line, index, timer });
    }
  }

  function handleUndo() {
    if (!pendingRemoval || !onUndoRemove) return;
    clearTimeout(pendingRemoval.timer);
    const { line, index } = pendingRemoval;
    setPendingRemoval(null);
    onUndoRemove(line, index);
  }

  const totalLabel = fmtKES(total);
  const showBreakdown = typeof subtotal === 'number' && typeof discount === 'number' && discount > 0;

  return (
    <section
      aria-label={ariaLabel}
      className={cn('flex min-h-0 w-full min-w-0 max-h-[calc(100dvh-6rem)] flex-col overflow-y-auto overscroll-contain rounded-2xl border border-zinc-200 bg-white shadow-sm', className)}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-900">Cart</h2>
        <button
          type="button"
          onClick={handleClearClick}
          disabled={!hasItems || isBusy}
          aria-label={confirmClear ? 'Confirm clear cart' : 'Clear cart'}
          className={`min-h-[44px] px-1 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-40 ${
            confirmClear ? 'text-red-600' : 'text-[#F97316] hover:text-[#ea580c]'
          }`}
        >
          {confirmClear ? 'Confirm Clear' : 'Clear'}
        </button>
      </div>

      {/* Line items */}
      <div className="flex-none overflow-visible px-4 py-4">
        {hasItems ? (
          <ul className="space-y-3" aria-label="Cart items">
            {items.map((line, index) => (
              <li
                key={line.productId}
                className="rounded-xl border border-zinc-100 bg-white p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold uppercase tracking-[0.02em] text-zinc-900">
                      {line.name}
                    </p>
                    <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-400">
                      Unit: {fmtKES(line.price)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-zinc-900">
                    {fmtKES(line.price * line.quantity)}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-full bg-zinc-100 p-1">
                    <button
                      type="button"
                      onClick={() => onQtyChange(line.productId, -1)}
                      disabled={isBusy}
                      aria-label={`Decrease quantity of ${line.name}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-600 transition hover:bg-white hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span
                      className="min-w-[2rem] px-1 text-center text-sm font-semibold tabular-nums text-zinc-900"
                      aria-label={`Quantity ${line.quantity}`}
                    >
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onQtyChange(line.productId, 1)}
                      disabled={isBusy}
                      aria-label={`Increase quantity of ${line.name}`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-600 transition hover:bg-white hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(line, index)}
                    disabled={isBusy}
                    aria-label={`Remove ${line.name} from cart`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-10 text-center">
            <p className="text-sm font-medium text-zinc-700">No items in cart</p>
            <p className="mt-1 text-xs text-zinc-500">Add products or services to start a bill.</p>
          </div>
        )}

        {/* Undo removal banner */}
        {pendingRemoval && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
            <span className="text-amber-800">
              <span className="font-medium">{pendingRemoval.line.name}</span> removed.
            </span>
            <button
              type="button"
              onClick={handleUndo}
              className="min-h-[44px] px-2 text-xs font-bold uppercase tracking-[0.08em] text-amber-900 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Undo
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-zinc-100 bg-[#F9FAFB] px-5 py-4">
        {showBreakdown && (
          <div className="mb-3 space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Subtotal</span>
              <span className="font-medium tabular-nums text-zinc-700">{fmtKES(subtotal || 0)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Discount</span>
              <span className="font-medium tabular-nums text-zinc-700">-{fmtKES(discount || 0)}</span>
            </div>
          </div>
        )}

        <div className="flex items-end justify-between gap-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Due Total</span>
          <span className="text-2xl font-bold tabular-nums tracking-tight text-zinc-900" aria-live="polite" aria-atomic="true">
            {totalLabel}
          </span>
        </div>
        {/* Screen-reader live region for total changes */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          Due total {totalLabel}
        </div>

        {children ? <div className="mt-4 space-y-3">{children}</div> : null}

        <div className="mt-4 space-y-3">
          {(onHold || (showSecondary && onSecondary)) ? (
            <div className={`grid gap-3 ${onHold && showSecondary && onSecondary ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {onHold ? (
                <button
                  type="button"
                  onClick={onHold}
                  disabled={!hasItems || !!holdDisabled || isBusy}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 text-sm font-bold uppercase tracking-[0.08em] text-zinc-900 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {holdLoading ? 'Holding...' : holdLabel}
                </button>
              ) : null}

              {showSecondary && onSecondary ? (
                <button
                  type="button"
                  onClick={onSecondary}
                  disabled={!hasItems || !!secondaryDisabled || isBusy}
                  title={secondaryDisabled && secondaryDisabledReason ? secondaryDisabledReason : undefined}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 text-sm font-bold uppercase tracking-[0.08em] text-[#C2410C] transition hover:bg-[#FF6A00] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {secondaryLoading ? 'Sending...' : secondaryLabel}
                </button>
              ) : null}
            </div>
          ) : null}

          {secondaryDisabled && secondaryDisabledReason ? (
            <p className="text-[11px] text-zinc-500">{secondaryDisabledReason}</p>
          ) : null}

          <button
            type="button"
            onClick={onCheckout}
            disabled={!hasItems || !!checkoutDisabled || isBusy}
            title={checkoutDisabled && checkoutDisabledReason ? checkoutDisabledReason : undefined}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 text-sm font-bold uppercase tracking-[0.1em] text-white shadow-[0_8px_20px_-8px_rgba(249,115,22,0.65)] transition hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {checkoutLoading ? 'Processing...' : checkoutLabel}
          </button>
          {checkoutDisabled && checkoutDisabledReason ? (
            <p className="text-[11px] text-zinc-500" role="status">{checkoutDisabledReason}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

