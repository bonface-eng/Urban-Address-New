'use client';

import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import {
  BUSINESS_CONTACT,
  PAYMENT_CONFIG,
  SYSTEM_CONFIG,
} from '@/lib/business-config';
import { fmtDate, fmtKES } from '@/lib/utils';
import type { AttendantSummaryRow } from '@/lib/commissions-engine';

export interface PayslipDialogProps {
  open: boolean;
  slips: AttendantSummaryRow[];
  periodLabel: string;
  mode: 'SINGLE' | 'ALL';
  onClose: () => void;
}

type PaperWidth = 58 | 80;

function formatNairobiNow(): string {
  return fmtDate(Date.now());
}

function SlipSheet({
  slip,
  periodLabel,
  paperWidth,
}: {
  slip: AttendantSummaryRow;
  periodLabel: string;
  paperWidth: PaperWidth;
}) {
  const charWidth = paperWidth === 58 ? 32 : 42;
  const widthPx = paperWidth === 58 ? '220px' : '300px';
  const eq = '='.repeat(charWidth);
  const dash = '-'.repeat(charWidth);

  return (
    <article
      className="payslip-page mx-auto bg-white px-4 py-4 font-mono text-[10px] leading-[1.4] text-black"
      style={{ width: widthPx }}
    >
      <div className="mb-1 text-center text-[11px] font-bold">
        -- ATTENDANT COMMISSION VOUCHER --
      </div>

      <div className="space-y-0.5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/logo.png"
          alt={SYSTEM_CONFIG.BUSINESS.NAME}
          className="mx-auto mb-1 h-8 w-auto object-contain"
        />
        <p className="text-[12px] font-bold uppercase">{SYSTEM_CONFIG.BUSINESS.NAME}</p>
        <p className="uppercase">{SYSTEM_CONFIG.BUSINESS.DEFAULT_BRANCH}</p>
        <p className="uppercase">{SYSTEM_CONFIG.BUSINESS.DEFAULT_LOCATION}</p>
        <p>TEL: {BUSINESS_CONTACT.PHONE}</p>
        <p className="font-bold">
          PAYBILL: {PAYMENT_CONFIG.PAYBILL} ACC: {PAYMENT_CONFIG.ACCOUNT_NO}
        </p>
      </div>

      <div className="my-1.5 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{eq}</div>
      <p className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider">
        ATTENDANT PAY SLIP
      </p>
      <div className="my-1.5 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{eq}</div>

      <div className="space-y-0.5">
        <div className="flex justify-between gap-2">
          <span>STAFF   :</span>
          <span className="truncate text-right font-bold uppercase">{slip.displayName}</span>
        </div>
        {slip.email && (
          <div className="flex justify-between gap-2">
            <span>EMAIL   :</span>
            <span className="truncate text-right">{slip.email}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>PERIOD  :</span>
          <span className="text-right font-bold uppercase">{periodLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>PRINTED :</span>
          <span className="text-right">{formatNairobiNow()}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>JOBS    :</span>
          <span className="text-right font-bold tabular-nums">{slip.jobCount}</span>
        </div>
      </div>

      <div className="my-1.5 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{dash}</div>
      <div className="grid grid-cols-[1fr_auto] gap-2 font-bold uppercase">
        <span>DESCRIPTION</span>
        <span className="text-right">AMOUNT</span>
      </div>
      <div className="my-1 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{dash}</div>

      <div className="space-y-1">
        {slip.details.length === 0 ? (
          <p className="py-1 text-center text-zinc-500">No earnings in this period</p>
        ) : (
          slip.details.map((d) => (
            <div key={d.key} className="grid grid-cols-[1fr_auto] items-start gap-2">
              <div className="min-w-0 break-words">
                <span className="uppercase">{d.serviceName}</span>
                <div className="text-[9px] text-zinc-600">
                  {d.plate ? `${d.plate} · ` : ''}
                  {d.dateMs ? fmtDate(d.dateMs) : ''}
                  {d.ratePercent != null ? ` · ${d.ratePercent}%` : ''}
                </div>
              </div>
              <span className="whitespace-nowrap text-right tabular-nums">
                {fmtKES(d.kind === 'TIP' ? d.tipEarned : d.commissionEarned)}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="my-1.5 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{dash}</div>

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>COMMISSION</span>
          <span className="tabular-nums">{fmtKES(slip.commission)}</span>
        </div>
        <div className="flex justify-between">
          <span>TIPS</span>
          <span className="tabular-nums">{fmtKES(slip.tips)}</span>
        </div>
        <div className="flex justify-between pt-1 text-[12px] font-bold">
          <span>NET PAY</span>
          <span className="tabular-nums">{fmtKES(slip.totalPay)}</span>
        </div>
      </div>

      <div className="my-2 overflow-hidden whitespace-nowrap text-center leading-none tracking-[-1px]">{dash}</div>

      {/* Signature lines */}
      <div className="mt-4 space-y-4 text-[9px] uppercase">
        <div>
          <p className="mb-3 text-zinc-600">Prepared By:</p>
          <div className="border-b border-dashed border-black" />
        </div>
        <div>
          <p className="mb-3 text-zinc-600">Received By ({slip.displayName}):</p>
          <div className="border-b border-dashed border-black" />
        </div>
        <div className="flex justify-between text-zinc-600">
          <span>Payment Date:</span>
          <span>____/____/______</span>
        </div>
      </div>

      <div className="mt-4 space-y-0.5 border-t border-dashed border-zinc-400 pt-2 text-center text-[9px] uppercase">
        <p className="font-bold">{SYSTEM_CONFIG.BUSINESS.LEGAL_NAME}</p>
        <p>THANK YOU FOR YOUR SERVICE</p>
      </div>
    </article>
  );
}

export function PayslipDialog({ open, slips, periodLabel, mode, onClose }: PayslipDialogProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(80);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || slips.length === 0) return null;

  const title =
    mode === 'ALL'
      ? `All Pay Slips (${slips.length} staff)`
      : `Pay Slip — ${slips[0].displayName}`;

  const handlePrint = () => {
    if (typeof window === 'undefined' || typeof window.print !== 'function') return;
    window.print();
  };

  return (
    <>
      <div
        className="app-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/40 p-3 backdrop-blur-md sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="app-modal-panel flex max-h-[min(92dvh,900px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_28px_90px_-24px_rgba(15,23,42,0.42)]">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-zinc-900">{title}</h3>
              <p className="text-xs text-zinc-500">Period: {periodLabel} · One slip per page when printing</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pay slip preview"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-500 hover:bg-[#FFF7ED] hover:text-[#C2410C]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center justify-between border-b border-zinc-100 bg-[#FAF9F7] px-5 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Paper width</span>
            <div role="group" aria-label="Paper width" className="inline-flex gap-1 rounded-lg border border-zinc-200 bg-white p-0.5">
              {([58, 80] as PaperWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={paperWidth === w}
                  onClick={() => setPaperWidth(w)}
                  className={`min-h-[34px] rounded-md px-3 font-mono text-xs font-bold transition ${
                    paperWidth === w ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {w}mm
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto bg-zinc-100 p-4 sm:p-6">
            {slips.map((slip) => (
              <div key={slip.attendantId} className="overflow-x-auto border border-zinc-300 bg-white shadow-sm">
                <SlipSheet slip={slip} periodLabel={periodLabel} paperWidth={paperWidth} />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-zinc-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C]"
            >
              <Printer className="h-4 w-4" />
              {mode === 'ALL' ? `Print All (${slips.length})` : 'Print Pay Slip'}
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated isolated print root for @media print */}
      <div id="payslip-print-root" className="hidden">
        {slips.map((slip) => (
          <SlipSheet key={`print-${slip.attendantId}`} slip={slip} periodLabel={periodLabel} paperWidth={paperWidth} />
        ))}
      </div>
    </>
  );
}
