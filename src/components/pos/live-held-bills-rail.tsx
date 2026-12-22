'use client';

import { Clock, RotateCcw } from 'lucide-react';
import { fmtDate, fmtKES, num } from '@/lib/utils';
import { ClearHeldBillButton } from './clear-held-bill-control';

export interface LiveHeldBillItem {
  id: string;
  label: string;
  sublabel: string;
  total: number;
  itemsCount: number;
  timestampMs?: number | null;
  createdAt?: string | null;
  badge?: string | null;
  canClear: boolean;
  clearDisabledReason?: string;
}

/**
 * Compact live held-bills column rendered simultaneously on ultra-wide monitors (>=1920px).
 * Gives cashiers instant visibility into open/held bills without opening a modal.
 */
export function LiveHeldBillsRail({
  title,
  bills,
  loading = false,
  busyId,
  activeOrderId,
  onRecall,
  onClear,
  onRefresh,
}: {
  title: string;
  bills: LiveHeldBillItem[];
  loading?: boolean;
  busyId?: string | null;
  activeOrderId?: string | null;
  onRecall: (id: string) => void;
  onClear: (id: string, label: string, total: number) => void;
  onRefresh: () => void;
}) {
  return (
    <aside
      aria-label={title}
      className="hidden h-full min-h-0 flex-col rounded-2xl border border-border bg-card shadow-sm 3xl:flex"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <h2 className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-foreground">
            {title}
          </h2>
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent/20 px-1.5 text-[10px] font-bold tabular-nums text-primary">
            {bills.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh held bills"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent/20 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-muted" />
          ))
        ) : bills.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background px-3 py-8 text-center">
            <p className="text-xs font-semibold text-muted-foreground">No held bills open</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Bills placed on hold appear here live.</p>
          </div>
        ) : (
          bills.map((bill) => {
            const isEditing = activeOrderId === bill.id;
            return (
              <div
                key={bill.id}
                className={`rounded-xl border p-3 transition ${
                  isEditing
                    ? 'border-[#FF6A00] bg-accent/20'
                    : 'border-border bg-card hover:border-accent/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">{bill.label}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {bill.sublabel} · {bill.itemsCount} item{bill.itemsCount === 1 ? '' : 's'}
                    </p>
                    {(bill.timestampMs || bill.createdAt) && (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {fmtDate(num(bill.timestampMs) || bill.createdAt)}
                      </p>
                    )}
                    {bill.badge && (
                      <span className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        {bill.badge}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-primary">
                    {fmtKES(bill.total)}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRecall(bill.id)}
                    className="min-h-[44px] flex-1 rounded-xl bg-primary px-3 text-xs font-bold uppercase tracking-[0.06em] text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]"
                  >
                    {isEditing ? 'Editing' : 'Recall'}
                  </button>
                  <ClearHeldBillButton
                    label={bill.label}
                    disabled={!bill.canClear}
                    busy={busyId === bill.id}
                    disabledReason={bill.clearDisabledReason}
                    onClick={() => onClear(bill.id, bill.label, bill.total)}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
