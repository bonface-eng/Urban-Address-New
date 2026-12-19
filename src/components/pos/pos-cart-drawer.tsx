'use client';

import { useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { fmtKES } from '@/lib/utils';

type Props = {
  itemCount: number;
  total: number;
  children: React.ReactNode;
};

/**
 * Desktop: renders cart inline. Mobile: sticky summary bar + bottom sheet.
 */
export function PosCartDrawer({ itemCount, total, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Desktop / tablet */}
      <div className="hidden lg:block">{children}</div>

      {/* Mobile sticky summary bar */}
      <div className="lg:hidden">
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-white/90">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">Current Bill</p>
              <p className="text-sm font-medium text-zinc-900">
                <span className="tabular-nums">{itemCount}</span> item{itemCount === 1 ? '' : 's'} · <span className="tabular-nums font-semibold">{fmtKES(total)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#F97316] px-5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(249,115,22,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              aria-label="View cart"
            >
              <ShoppingBag className="h-4 w-4" />
              View Cart
            </button>
          </div>
        </div>
        {/* Spacer so content isn't hidden behind bar */}
        <div className="h-24 lg:hidden" />

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Cart">
            <button type="button" className="absolute inset-0 bg-black/35" aria-label="Close cart" onClick={() => setOpen(false)} />
            <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl border-t border-zinc-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-1 w-10 rounded-full bg-zinc-200 absolute left-1/2 top-2 -translate-x-1/2" aria-hidden="true" />
                  <span className="text-sm font-semibold text-zinc-900">Cart</span>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" aria-label="Close cart">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="min-h-0 overflow-auto p-3">{children}</div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

