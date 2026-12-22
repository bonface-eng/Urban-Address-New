'use client';

import { useState } from 'react';
import { FileText, Printer, RefreshCw, X } from 'lucide-react';
import { fmtKES } from '@/lib/utils';

type ReportOrder = {
  id: string; type?: string | null; status?: string | null; total?: number | null;
  timestamp_ms?: number | null; created_at?: string | null; payment_method?: string | null;
  customer_name?: string | null; items?: unknown;
};
type ClearedHold = { order_id: string; cleared_at: string; reason?: string | null; order_snapshot?: Record<string, unknown> };
type ReportPayload = {
  reportDate: string; generatedAt: string; timezone: string;
  staff: { id: string; name: string; role: string };
  transactions: ReportOrder[]; heldBills: ReportOrder[]; clearedHeldBills: ClearedHold[];
  totals: { paidCount: number; paidAmount: number; heldCount: number; heldAmount: number; clearedHeldCount: number; clearedHeldAmount: number };
  archiveAvailable: boolean;
};

function timeLabel(row: ReportOrder) {
  const value = row.timestamp_ms ? new Date(row.timestamp_ms) : new Date(row.created_at || '');
  return Number.isNaN(value.getTime()) ? '—' : value.toLocaleTimeString('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' });
}
function itemCount(value: unknown) { return Array.isArray(value) ? value.length : 0; }

export function DailyXReportButton() {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/pos/x-report', { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Unable to generate your X-report.');
      setReport(body as ReportPayload); setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate your X-report.');
    } finally { setLoading(false); }
  }

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 print:hidden">
        <button type="button" onClick={generate} disabled={loading}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-zinc-950 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-xl transition hover:bg-[#C2410C] disabled:opacity-60">
          {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {loading ? 'Generating…' : 'Generate X-report'}
        </button>
        {error && <p role="alert" className="mt-2 max-w-xs rounded-lg border border-red-200 bg-white p-3 text-xs text-red-700 shadow-lg">{error}</p>}
      </div>

      {open && report && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6 print:static print:block print:overflow-visible print:bg-white print:p-0">
          <section className="x-report-sheet w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-8 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
            <div className="mb-5 flex items-center justify-between gap-3 print:hidden">
              <div><p className="text-xs font-bold uppercase tracking-widest text-orange-700">Daily reconciliation</p><h2 className="text-xl font-black text-zinc-950">Staff X-Report</h2></div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-bold text-white"><Printer className="h-4 w-4" /> Print</button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close X-report" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200"><X className="h-4 w-4" /></button>
              </div>
            </div>

            <header className="border-b-2 border-zinc-950 pb-4 text-center">
              <h1 className="text-xl font-black uppercase tracking-wide text-zinc-950">Urban Auto Express</h1>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em]">Daily Staff X-Report · Interim Shift Report</p>
              <p className="mt-2 text-sm font-semibold">Business date: {report.reportDate} (Africa/Nairobi)</p>
              <p className="mt-1 text-xs text-zinc-600">Generated: {new Date(report.generatedAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</p>
            </header>

            <div className="grid grid-cols-2 gap-3 border-b border-zinc-300 py-4 text-sm sm:grid-cols-3">
              <div><p className="text-[10px] font-bold uppercase text-zinc-500">Staff member</p><p className="font-bold">{report.staff.name}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-zinc-500">Role</p><p className="font-bold">{report.staff.role}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-zinc-500">Staff ID</p><p className="break-all font-mono text-xs">{report.staff.id}</p></div>
            </div>

            <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Summary label="Paid transactions" value={String(report.totals.paidCount)} amount={fmtKES(report.totals.paidAmount)} />
              <Summary label="Open held bills" value={String(report.totals.heldCount)} amount={fmtKES(report.totals.heldAmount)} />
              <Summary label="Cleared held bills" value={String(report.totals.clearedHeldCount)} amount={fmtKES(report.totals.clearedHeldAmount)} />
            </div>

            <ReportSection title="Cleared / Paid Transactions" rows={report.transactions} empty="No paid transactions recorded for this staff member today." />
            <ReportSection title="Outstanding Held Bills" rows={report.heldBills} empty="No outstanding held bills." />

            <section className="mt-5">
              <h3 className="border-b border-zinc-400 pb-2 text-xs font-black uppercase tracking-wider">Previously Cleared Held Bills</h3>
              {report.archiveAvailable ? report.clearedHeldBills.length ? (
                <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="border-b text-left"><th className="py-2">Time</th><th>Bill ref</th><th>Reason</th><th className="text-right">Value</th></tr></thead><tbody>
                  {report.clearedHeldBills.map((row) => <tr key={row.order_id} className="border-b border-zinc-200"><td className="py-2">{new Date(row.cleared_at).toLocaleTimeString('en-KE', { timeZone: 'Africa/Nairobi' })}</td><td>{row.order_id.slice(0, 12)}</td><td>{row.reason || '—'}</td><td className="text-right">{fmtKES(Number(row.order_snapshot?.total || 0))}</td></tr>)}
                </tbody></table></div>
              ) : <p className="py-3 text-xs text-zinc-500">No held bills cleared today.</p> : <p className="py-3 text-xs text-amber-800">Historical held-bill archive is not enabled yet. Apply the supplied Supabase migration to include cleared held bills in this report.</p>}
            </section>

            {!report.archiveAvailable && <p className="mt-3 border border-amber-300 bg-amber-50 p-2 text-[10px] text-amber-900">Cleared-held-bill history is unavailable until the archive migration is applied. Paid transactions and currently held bills are shown above.</p>}

            <div className="mt-8 border-t-2 border-zinc-950 pt-4">
              <p className="text-center text-xs font-black uppercase tracking-[0.18em]">Supervisor / Manager Verification</p>
              <p className="mt-1 text-center text-[10px] text-zinc-600">Review and stamp the complete report. This section is reserved for physical authorization.</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1.2fr]">
                <div className="flex min-h-32 flex-col items-center justify-center border-2 border-dashed border-zinc-500 p-3 text-center">
                  <span className="text-xs font-black uppercase tracking-widest text-zinc-500">Official stamp</span>
                  <span className="mt-2 text-[10px] text-zinc-400">STAMP THE FULL REPORT HERE</span>
                </div>
                <div className="flex min-h-32 flex-col justify-end border border-zinc-300 p-3">
                  <div className="mb-2 border-b border-zinc-700" />
                  <p className="text-xs font-bold">Supervisor / Manager signature</p>
                  <p className="mt-2 text-[10px] text-zinc-500">Printed name: ______________________________</p>
                  <p className="mt-1 text-[10px] text-zinc-500">Date & time: __________________________________</p>
                </div>
              </div>
              <p className="mt-4 text-center text-[9px] font-semibold uppercase tracking-wider text-zinc-500">End of staff daily X-report · Retain for shift reconciliation</p>
            </div>
          </section>
          <style jsx global>{`
            @media print {
              @page { size: A4 portrait; margin: 12mm; }
              body * { visibility: hidden !important; }
              .x-report-sheet, .x-report-sheet * { visibility: visible !important; }
              .x-report-sheet { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; max-width: none !important; }
            }
          `}</style>
        </div>
      )}
    </>
  );
}

function Summary({ label, value, amount }: { label: string; value: string; amount: string }) {
  return <div className="rounded-lg border border-zinc-300 p-3"><p className="text-[9px] font-bold uppercase text-zinc-500">{label}</p><p className="mt-1 text-lg font-black tabular-nums">{value}</p><p className="text-xs font-semibold">{amount}</p></div>;
}

function ReportSection({ title, rows, empty }: { title: string; rows: ReportOrder[]; empty: string }) {
  return <section className="mt-5"><h3 className="border-b border-zinc-400 pb-2 text-xs font-black uppercase tracking-wider">{title} <span className="float-right">{rows.length}</span></h3>
    {rows.length ? <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="border-b text-left"><th className="py-2">Time</th><th>Reference</th><th>Department</th><th>Customer / items</th><th>Status</th><th className="text-right">Amount</th></tr></thead><tbody>
      {rows.map((row) => <tr key={row.id} className="border-b border-zinc-200"><td className="py-2 whitespace-nowrap">{timeLabel(row)}</td><td className="font-mono">{row.id.slice(0, 10)}</td><td>{row.type || '—'}</td><td>{row.customer_name || `${itemCount(row.items)} item(s)`}</td><td className="font-bold">{row.status}</td><td className="text-right font-semibold">{fmtKES(Number(row.total || 0))}</td></tr>)}
    </tbody></table></div> : <p className="py-3 text-xs text-zinc-500">{empty}</p>}
  </section>;
}
