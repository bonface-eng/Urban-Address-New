'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  FileText,
  Maximize2,
  Printer,
  RotateCcw,
  Ruler,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { accountNumberForBusiness, BUSINESS_CONTACT, PAYMENT_CONFIG, SYSTEM_CONFIG } from '@/lib/business-config';
import { formatMoneyPlain, generateReceiptTxt, type ReceiptData } from '@/lib/receipt-utils';

export interface ReceiptPreviewProps {
  data: ReceiptData;
  onClose?: () => void;
  onPrinted?: (data: ReceiptData) => void;
  className?: string;
}

type PaperWidth = 58 | 80;

export function ReceiptPreview({ data, onClose, onPrinted, className }: ReceiptPreviewProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(80);
  const [zoom, setZoom] = useState(100);
  const [isExpanded, setIsExpanded] = useState(false);

  const isUnpaid = data.status === 'PENDING' || data.status === 'DRAFT' || !data.status;
  const isCarwash = String(data.type).toUpperCase() === 'CARWASH';
  const isLounge = String(data.type).toUpperCase() === 'LOUNGE';
  const isCarpet = String(data.jobType || '').toUpperCase() === 'CARPET';

  const brandHeader = isLounge ? SYSTEM_CONFIG.BUSINESS.LOUNGE_NAME : SYSTEM_CONFIG.BUSINESS.NAME;
  const resolvedBranchName = (data.branchName || SYSTEM_CONFIG.BUSINESS.DEFAULT_BRANCH).toUpperCase();
  const resolvedLocation = (data.branchLocation || SYSTEM_CONFIG.BUSINESS.DEFAULT_LOCATION).toUpperCase();
  const accountNo = accountNumberForBusiness(data.type);
  const receiptRef = data.receiptNumber || data.id;

  const dateObj = useMemo(() => new Date(data.timestamp || Date.now()), [data.timestamp]);
  const nairobiParts = useMemo(() => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dateObj);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
    return { dateStr: `${get('day')}/${get('month')}/${get('year')}`, timeStr: `${get('hour')}:${get('minute')}` };
  }, [dateObj]);
  const dateStr = nairobiParts.dateStr;
  const timeStr = nairobiParts.timeStr;

  const discount = Number(data.discount) || 0;
  const subtotal = data.subtotal !== undefined ? Number(data.subtotal) : Number(data.total || 0) + discount;
  const charWidth = paperWidth === 58 ? 32 : 42;
  const receiptPixelWidth = paperWidth === 58 ? '228px' : '302px';

  const topTag = data.isReprint
    ? '-- REPRINT / DUPLICATE COPY --'
    : isUnpaid
      ? '-- PROVISIONAL BILL - NOT PAID --'
      : '-- PAID RECEIPT --';

  const receiptTitle = isCarwash
    ? isCarpet ? 'CARPET SERVICE' : isUnpaid ? 'SERVICE QUOTE' : 'CAR WASH RECEIPT'
    : isLounge
      ? isUnpaid ? 'BILL QUOTATION' : 'LOUNGE RECEIPT'
      : isUnpaid ? 'RETAIL QUOTATION' : 'RETAIL RECEIPT';

  function handleBrowserPrint() {
    if (typeof window === 'undefined') return;
    document.body.dataset.printWidth = `${paperWidth}mm`;
    window.print();
    onPrinted?.(data);
  }

  function handleDownloadTxt() {
    const content = generateReceiptTxt(data, paperWidth);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receiptRef.replace(/[^a-zA-Z0-9_-]/g, '')}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const Divider = ({ char }: { char: '=' | '-' }) => (
    <div className="my-1 w-full select-none overflow-hidden whitespace-nowrap text-center font-mono text-[10px] leading-none tracking-[-1px] text-black">
      {char.repeat(charWidth)}
    </div>
  );

  const ReceiptContent = () => (
    <div className="w-full select-text bg-card py-2 font-mono text-[10px] leading-[1.38] text-black">
      <div className="mb-1 text-center text-[10px] font-bold tracking-tight">{topTag}</div>

      <div className="mb-1 flex justify-center">
        <Image
          src="/assets/logo.png"
          alt="Urban Auto Express"
          width={120}
          height={38}
          className="h-8 w-auto object-contain grayscale contrast-125"
        />
      </div>

      <div className="space-y-0.5 text-center">
        <h4 className="text-[12px] font-bold uppercase leading-tight tracking-tight">{brandHeader}</h4>
        <p className="text-[10px] uppercase">{resolvedBranchName}</p>
        <p className="text-[10px] uppercase">{resolvedLocation}</p>
        <p className="text-[10px]">TEL: {BUSINESS_CONTACT.PHONE}</p>
        <p className="text-[10px]">PIN: {SYSTEM_CONFIG.BUSINESS.VAT_NUMBER}</p>
        <p className="pt-0.5 text-[10px] font-bold">PAYBILL: {PAYMENT_CONFIG.PAYBILL} ACC: {accountNo}</p>
      </div>

      <div className="my-1.5">
        <Divider char="=" />
        <div className="py-0.5 text-center text-[11px] font-bold uppercase tracking-wider">{receiptTitle}</div>
        <Divider char="=" />
      </div>

      <div className="space-y-0.5 text-[10px]">
        <div className="flex justify-between gap-2">
          <span className="shrink-0">REF NO :</span>
          <span className="truncate text-right font-bold">{receiptRef}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>DATE :</span>
          <span>{dateStr} {timeStr}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>DEPT :</span>
          <span className="uppercase">{String(data.type || 'POS')}</span>
        </div>
        {data.cashierName && (
          <div className="flex justify-between gap-2">
            <span className="shrink-0">CASHIER:</span>
            <span className="truncate text-right font-bold uppercase">{data.cashierName}</span>
          </div>
        )}
        {isLounge && data.tableNumber && (
          <div className="flex justify-between gap-2">
            <span>TABLE :</span>
            <span className="font-bold">{data.tableNumber}</span>
          </div>
        )}
        {isCarwash && data.attendantName && (
          <div className="flex justify-between gap-2">
            <span className="shrink-0">ATTEND :</span>
            <span className="truncate text-right font-bold uppercase">{data.attendantName}</span>
          </div>
        )}
        {isCarwash && data.plateNumber && (
          <div className="flex justify-between gap-2">
            <span>{isCarpet ? 'REF NO :' : 'PLATE  :'}</span>
            <span className="font-bold uppercase">{data.plateNumber}</span>
          </div>
        )}
        {isCarwash && !isCarpet && (data.vehicleMake || data.vehicleModel) && (
          <div className="flex justify-between gap-2">
            <span className="shrink-0">VEHICLE:</span>
            <span className="truncate text-right uppercase">{[data.vehicleMake, data.vehicleModel].filter(Boolean).join(' ')}</span>
          </div>
        )}
        {isCarwash && !isCarpet && data.vehicleColor && (
          <div className="flex justify-between gap-2">
            <span>COLOUR :</span>
            <span className="uppercase">{data.vehicleColor}</span>
          </div>
        )}
        {isCarwash && isCarpet && data.carpetDimensions && (
          <div className="flex justify-between gap-2">
            <span>SIZE   :</span>
            <span className="uppercase">{data.carpetDimensions}</span>
          </div>
        )}
        {data.customerName && (
          <div className="flex justify-between gap-2">
            <span className="shrink-0">CLIENT :</span>
            <span className="truncate text-right uppercase">{data.customerName}</span>
          </div>
        )}
        {data.customerPhone && (
          <div className="flex justify-between gap-2">
            <span>PHONE  :</span>
            <span>{data.customerPhone}</span>
          </div>
        )}
      </div>

      <div className="mt-1">
        <Divider char="-" />
        <div className={cn('grid pb-0.5 text-[10px] font-bold uppercase', paperWidth === 58 ? 'grid-cols-[1fr_28px_58px] gap-1' : 'grid-cols-[1fr_34px_74px] gap-1')}>
          <span>ITEM</span>
          <span className="text-center">QTY</span>
          <span className="text-right">TOTAL</span>
        </div>
        <Divider char="-" />

        <div className="space-y-1 py-0.5">
          {data.items.map((item, idx) => {
            const qty = Number(item.quantity) || 1;
            const unit = Number(item.price) || 0;
            return (
              <div key={item.productId || item.id || idx} className={cn('grid items-start text-[10px] leading-tight', paperWidth === 58 ? 'grid-cols-[1fr_28px_58px] gap-1' : 'grid-cols-[1fr_34px_74px] gap-1')}>
                <div className="min-w-0 break-words pr-1">
                  <div className="uppercase">{item.name}</div>
                  <div className="text-[9px] text-muted-foreground">@ {formatMoneyPlain(unit)} ea</div>
                  {item.notes && <div className="text-[9px] italic text-muted-foreground">{item.notes}</div>}
                </div>
                <div className="text-center tabular-nums">{qty}</div>
                <div className="text-right tabular-nums">{formatMoneyPlain(qty * unit)}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-1">
        <Divider char="-" />
        <div className="space-y-0.5 text-[10px]">
          {discount > 0 && (
            <>
              <div className="flex justify-between">
                <span>SUBTOTAL</span>
                <span className="tabular-nums">KES {formatMoneyPlain(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>DISCOUNT</span>
                <span className="tabular-nums">-KES {formatMoneyPlain(discount)}</span>
              </div>
            </>
          )}
          {Number(data.tax) > 0 && (
            <div className="flex justify-between">
              <span>TAX</span>
              <span className="tabular-nums">KES {formatMoneyPlain(data.tax)}</span>
            </div>
          )}
          {Number(data.tip) > 0 && (
            <div className="flex justify-between">
              <span>TIP</span>
              <span className="tabular-nums">KES {formatMoneyPlain(data.tip)}</span>
            </div>
          )}
          <div className="flex justify-between pt-0.5 text-[11px] font-bold">
            <span>{isUnpaid ? 'TOTAL DUE' : 'GRAND TOTAL'}</span>
            <span className="tabular-nums">KES {formatMoneyPlain(data.total)}</span>
          </div>
          {!isUnpaid && data.paymentMethod && (
            <>
              <div className="flex justify-between pt-0.5">
                <span>PAYMENT</span>
                <span className="font-bold uppercase">{data.paymentMethod}</span>
              </div>
              {data.paymentRef && (
                <div className="flex justify-between">
                  <span>REF / MPESA</span>
                  <span className="font-bold uppercase">{data.paymentRef}</span>
                </div>
              )}
              {data.paymentMethod.toUpperCase() === 'CASH' && data.cashTendered != null && (
                <>
                  <div className="flex justify-between">
                    <span>CASH PAID</span>
                    <span className="tabular-nums">KES {formatMoneyPlain(data.cashTendered)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CHANGE</span>
                    <span className="tabular-nums">KES {formatMoneyPlain(data.changeDue || 0)}</span>
                  </div>
                </>
              )}
              {Number(data.balanceDue) > 0 && (
                <div className="flex justify-between font-bold">
                  <span>BALANCE</span>
                  <span className="tabular-nums">KES {formatMoneyPlain(data.balanceDue)}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-1">
        <Divider char="-" />
        <div className="space-y-0.5 pt-1 text-center text-[10px]">
          <p className="font-bold uppercase">
            {data.isReprint ? 'STATUS: *** REPRINT COPY ***' : isUnpaid ? 'STATUS: QUOTATION - NOT PAID' : 'STATUS: *** PAID ***'}
          </p>
          <p className="uppercase">THANK YOU FOR YOUR PATRONAGE</p>
          <p className="font-bold uppercase">{SYSTEM_CONFIG.BUSINESS.LEGAL_NAME}</p>
        </div>
      </div>
    </div>
  );

  const SlipCanvas = ({ expanded = false }: { expanded?: boolean }) => (
    <div
      className={cn(
        'relative flex w-full items-start justify-center overflow-auto rounded-xl border border-border p-4',
        expanded ? 'min-h-[420px] bg-muted/70' : 'min-h-[300px] bg-muted'
      )}
    >
      <div
        className="h-fit shrink-0 border border-border bg-card px-3 py-2 shadow-sm"
        style={{ width: receiptPixelWidth, transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
      >
        <ReceiptContent />
        <div className="mt-2 border-t border-dashed border-border pt-1.5 text-center font-mono text-[8px] tracking-widest text-muted-foreground">
          --- END OF RECEIPT ---
        </div>
      </div>
    </div>
  );

  return (
    <div className={cn('rounded-2xl border border-accent/40 bg-card p-4 text-foreground shadow-sm', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white shadow-sm shadow-primary/30">
            <Ruler className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">
              {data.isReprint ? 'Receipt Reprint Preview' : 'Thermal Receipt Preview'}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {receiptRef} · {paperWidth}mm
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"
          >
            <Maximize2 className="h-3.5 w-3.5" /> Expand
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-accent/40 bg-secondary p-1">
          {([58, 80] as PaperWidth[]).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setPaperWidth(w)}
              className={cn(
                'h-7 rounded-md px-3 font-mono text-[10px] font-bold transition',
                paperWidth === w ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-primary'
              )}
            >
              {w}mm
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom((z) => Math.max(60, z - 10))} aria-label="Zoom out" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"><ZoomOut className="h-3.5 w-3.5" /></button>
          <span className="w-10 text-center font-mono text-[10px] font-bold text-muted-foreground">{zoom}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(130, z + 10))} aria-label="Zoom in" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom(100)} aria-label="Reset zoom" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"><RotateCcw className="h-3 w-3" /></button>
        </div>
      </div>

      <SlipCanvas />

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleBrowserPrint}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-primary/30 transition hover:bg-primary/90"
        >
          <Printer className="h-4 w-4" />
          {data.isReprint ? 'Print Duplicate' : 'Print Receipt'}
        </button>
        <button
          type="button"
          onClick={handleDownloadTxt}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/20 px-4 text-xs font-bold uppercase tracking-wider text-primary transition hover:bg-accent/40"
        >
          <FileText className="h-4 w-4" />
          Export POS TXT
        </button>
      </div>

      {/* Expanded inspection modal */}
      {isExpanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Expanded thermal receipt preview">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col gap-3 rounded-2xl border border-accent/40 bg-card p-4 text-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <h3 className="font-mono text-sm font-bold text-foreground">Thermal Receipt ({paperWidth}mm)</h3>
                <p className="text-xs text-muted-foreground">{receiptRef}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-accent/20 hover:text-primary"
                aria-label="Close expanded preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              <SlipCanvas expanded />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBrowserPrint}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90"
              >
                <Printer className="h-4 w-4" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/20 px-4 text-xs font-bold uppercase tracking-wider text-primary hover:bg-accent/40"
              >
                <FileText className="h-4 w-4" /> Save TXT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Isolated print root rendered only during @media print */}
      <div id="print-root" className="hidden" style={{ width: `${paperWidth}mm` }}>
        <ReceiptContent />
      </div>
    </div>
  );
}
