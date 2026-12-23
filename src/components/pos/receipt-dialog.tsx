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
      className="app-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/40 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isUnpaid ? 'Provisional bill preview' : 'Receipt preview'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-modal-panel flex max-h-[min(92dvh,900px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_28px_90px_-24px_rgba(15,23,42,0.42)]">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 bg-[#FFF9F2] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-zinc-900">
              {data.isReprint
                ? 'Receipt Reprint (Duplicate)'
                : isUnpaid
                  ? 'Provisional Bill — Not Paid'
                  : 'Receipt Ready'}
            </h2>
            <p className="text-[11px] text-zinc-500">
              {data.receiptNumber || data.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#C2410C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <ReceiptPreview data={data} />
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-zinc-100 bg-[#FAF9F7] px-5 py-3">
          {onNewSale && (
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]"
            >
              <Plus className="h-4 w-4" /> New Sale
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center rounded-xl border border-zinc-300 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-[#FFF7ED]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
