'use client';

import { useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import type { ReceiptData } from '@/lib/receipt-utils';
import { ReceiptPreview } from './receipt-preview';

export function ReceiptDialog({
  data,
  open,
  onClose,
  onNewSale,
}: {
  data: ReceiptData | null;
  open: boolean;
  onClose: () => void;
  onNewSale?: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !data) return null;

  const isUnpaid = data.status === 'PENDING' || data.status === 'DRAFT' || !data.status;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isUnpaid ? 'Provisional bill preview' : 'Receipt preview'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[100dvh] w-full max-w-2xl flex-col overflow-hidden bg-card shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-accent/40">
        <div className="flex shrink-0 items-center justify-between border-b border-border bg-secondary px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              {data.isReprint
                ? 'Receipt Reprint (Duplicate)'
                : isUnpaid
                  ? 'Provisional Bill — Not Paid'
                  : 'Receipt Ready'}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              {data.receiptNumber || data.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <ReceiptPreview data={data} />
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-5 py-3">
          {onNewSale && (
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" /> New Sale
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center rounded-xl border border-border bg-card px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-accent/20"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
