'use client';

import { useState } from 'react';
import { FileText, Printer, X, RefreshCw } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, num } from '@/lib/utils';
import { getPeriodBounds } from '@/lib/period-filters';

type XReportOrder = {
  id: string;
  type: string | null;
  status: string | null;
  total: number | null;
  discount: number | null;
  timestamp_ms: number | null;
  created_at: string | null;
  payment_method: string | null;
  payment_ref: string | null;
  cashier_name: string | null;
  customer_name: string | null;
};

const HELD_STATUSES = new Set(['PENDING', 'UNPAID', 'DRAFT', 'AWAITING_PAYMENT']);
const money = (value: number | null | undefined) => `KES ${fmtKES(num(value))}`;

function dateTime(order: XReportOrder) {
  const value = num(order.timestamp_ms) || (order.created_at ? new Date(order.created_at).getTime() : 0);
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(value));
}

export function DailyXReportButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<XReportOrder[]>([]);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [reportDate, setReportDate] = useState('');
  const [generatedAt, setGeneratedAt] = useState('');

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error('Your session has expired. Sign in again to generate your X-report.');

      const [{ data: profile, error: profileError }, bounds] = await Promise.all([
        supabase.from('profiles').select('display_name,role').eq('id', auth.user.id).maybeSingle(),
        Promise.resolve(getPeriodBounds('TODAY')),
      ]);
      if (profileError) throw profileError;

      const { data, error: orderError } = await supabase
        .from('orders')
        .select('id,type,status,total,discount,timestamp_ms,created_at,payment_method,payment_ref,cashier_name,customer_name')
        .eq('cashier_id', auth.user.id)
        .gte('timestamp_ms', bounds.startMs ?? 0)
        .lte('timestamp_ms', bounds.endMs ?? Date.now())
        .order('timestamp_ms', { ascending: true })
        .limit(5000);
      if (orderError) throw orderError;

      const name = String(profile?.display_name || auth.user.user_metadata?.full_name || auth.user.email || 'Staff');
      const role = String(profile?.role || 'STAFF').replace(/_/g, ' ');
      const now = new Date();
      setStaffName(name);
      setStaffRole(role);
      setReportDate(new Intl.DateTimeFormat('en-KE', {
        timeZone: 'Africa/Nairobi', day: '2-digit', month: 'long', year: 'numeric',
      }).format(now));
      setGeneratedAt(new Intl.DateTimeFormat('en-KE', {
        timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short',
      }).format(now));
      setOrders((data || []) as XReportOrder[]);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate your daily X-report.');
      setOpen(true);
    } finally {
      setLoading(false);
    }
  }

  const held = orders.filter((order) => HELD_STATUSES.has(String(order.status || '').toUpperCase()));
  const cleared = orders.filter((order) => ['PAID', 'CLEARED', 'SETTLED'].includes(String(order.status || '').toUpperCase()));
  const other = orders.filter((order) => !HELD_STATUSES.has(String(order.status || '').toUpperCase()) &&
    !['PAID', 'CLEARED', 'SETTLED'].includes(String(order.status || '').toUpperCase()));
  const clearedTotal = cleared.reduce((sum, order) => sum + num(order.total), 0);
  const heldTotal = held.reduce((sum, order) => sum + num(order.total), 0);

  function printReport() {
    if (typeof window !== 'undefined') window.print();
  }

  function TransactionRows({ rows }: { rows: XReportOrder[] }) {
    if (!rows.length) return <p className="py-3 text-center text-xs text-zinc-500">No transactions in this section.</p>;
    return (
      <table className="w-full border-collapse text-[11px]">
        <thead><tr className="border-b border-zinc-400 text-left uppercase">
          <th className="py-2 pr-2">Time / Ref</th><th className="py-2 pr-2">Department / Customer</th>
          <th className="py-2 pr-2">Payment / Status</th><th className="py-2 text-right">Amount</th>
        </tr></thead>
        <tbody>{rows.map((order) => (
          <tr key={order.id} className="border-b border-zinc-200 align-top">
            <td className="py-2 pr-2"><div>{dateTime(order)}</div><div className="break-all text-[9px] text-zinc-500">{order.id}</div></td>
            <td className="py-2 pr-2"><div>{order.type || '—'}</div><div className="text-zinc-500">{order.customer_name || 'Walk-in'}</div></td>
            <td className="py-2 pr-2"><div>{order.payment_method || '—'}</div><div className="font-semibold">{order.status || 'UNKNOWN'}</div></td>
            <td className="py-2 text-right font-semibold tabular-nums">{money(order.total)}</td>
          </tr>
        ))}</tbody>
      </table>
    );
  }

  return (
    <>
      <button type="button" onClick={generate} disabled={loading}
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#EA580C] disabled:opacity-60">
        {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
        {loading ? 'Generating…' : 'Generate X-Report'}
      </button>
      {error && !open && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6">
          <div className="no-print sticky top-0 z-10 ml-auto flex gap-2">
            <button type="button" onClick={generate} disabled={loading} className="rounded-lg bg-white p-2 text-zinc-700 shadow"><RefreshCw className="h-4 w-4" /></button>
            <button type="button" onClick={printReport} className="inline-flex items-center gap-2 rounded-lg bg-[#FF6A00] px-4 py-2 text-xs font-bold text-white shadow"><Printer className="h-4 w-4" /> Print X-Report</button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-white p-2 text-zinc-700 shadow" aria-label="Close X-report"><X className="h-4 w-4" /></button>
          </div>
          <article id="daily-x-report-print" className="mx-auto mt-3 w-full max-w-3xl bg-white p-6 text-zinc-950 shadow-xl sm:p-9">
            <header className="border-b-2 border-zinc-900 pb-4 text-center">
              <h1 className="text-xl font-black uppercase tracking-wide">Urban Auto Express</h1>
              <p className="mt-1 text-sm font-bold uppercase tracking-[0.18em]">Daily Staff X-Report</p>
              <p className="mt-2 text-xs">Business day: {reportDate} · Africa/Nairobi</p>
            </header>
            <section className="grid grid-cols-2 gap-3 border-b border-zinc-300 py-4 text-xs">
              <div><span className="text-zinc-500">Staff member</span><p className="font-bold">{staffName}</p></div>
              <div><span className="text-zinc-500">Role</span><p className="font-bold">{staffRole}</p></div>
              <div><span className="text-zinc-500">Report generated</span><p className="font-semibold">{generatedAt}</p></div>
              <div><span className="text-zinc-500">Transactions</span><p className="font-semibold">{orders.length}</p></div>
            </section>
            {error ? <p role="alert" className="py-6 text-sm text-red-700">{error}</p> : (
              <>
                <section className="py-4">
                  <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-black uppercase">Cleared bills / Paid transactions</h2><strong className="text-sm">{money(clearedTotal)}</strong></div>
                  <TransactionRows rows={cleared} />
                </section>
                <section className="border-t border-zinc-300 py-4">
                  <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-black uppercase">Held bills still outstanding</h2><strong className="text-sm">{money(heldTotal)}</strong></div>
                  <TransactionRows rows={held} />
                  <p className="mt-2 text-[10px] text-zinc-500">Held bills are outstanding and are not included in cleared revenue.</p>
                </section>
                {other.length > 0 && <section className="border-t border-zinc-300 py-4"><h2 className="mb-2 text-sm font-black uppercase">Other / reversed transactions</h2><TransactionRows rows={other} /></section>}
                <section className="mt-4 grid grid-cols-2 gap-4 border-y-2 border-zinc-900 py-4 text-xs">
                  <div><span className="text-zinc-500">Cleared transaction count</span><p className="text-lg font-black">{cleared.length}</p></div>
                  <div><span className="text-zinc-500">Held bill count</span><p className="text-lg font-black">{held.length}</p></div>
                  <div><span className="text-zinc-500">Cleared amount</span><p className="text-lg font-black">{money(clearedTotal)}</p></div>
                  <div><span className="text-zinc-500">Outstanding held amount</span><p className="text-lg font-black">{money(heldTotal)}</p></div>
                </section>
              </>
            )}
            <footer className="mt-8 break-inside-avoid">
              <p className="mb-3 text-center text-[10px] font-bold uppercase tracking-[0.2em]">Supervisor / Manager Verification</p>
              <div className="grid grid-cols-2 gap-8">
                <div className="flex h-32 flex-col items-center justify-center border-2 border-dashed border-zinc-400 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Official stamp</span>
                  <span className="mt-1 text-[9px] text-zinc-500">Stamp the complete report here</span>
                </div>
                <div className="flex h-32 flex-col justify-end">
                  <div className="border-b border-zinc-900" />
                  <p className="mt-2 text-[10px] font-bold uppercase">Supervisor / Manager signature</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Name: __________________________</p>
                  <p className="mt-1 text-[9px] text-zinc-500">Date: ___________________________</p>
                </div>
              </div>
              <p className="mt-5 text-center text-[9px] text-zinc-500">Generated from authenticated staff transactions. Keep this report for shift reconciliation.</p>
            </footer>
          </article>
          <style jsx global>{`
            @media print {
              @page { margin: 12mm; }
              body * { visibility: hidden !important; }
              #daily-x-report-print, #daily-x-report-print * { visibility: visible !important; }
              #daily-x-report-print { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
              .no-print { display: none !important; }
              body { background: white !important; }
              tr, section, footer { break-inside: avoid; }
            }
          `}</style>
        </div>
      )}
    </>
  );
}
