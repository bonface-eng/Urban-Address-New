'use client';

import { useMemo, useState } from 'react';
import { Banknote, Calculator, CheckCircle2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { buildCommissionEventKey, calculateCarwashCommissions } from '@/lib/carwash-commission';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type CalcLine = {
  id: string;
  serviceName: string;
  price: number;
  quantity: number;
  ratePercent: number;
};

type LedgerRow = {
  id: string;
  ticket_id: string;
  attendant_name: string;
  service_name: string;
  base_amount: number;
  rate: number | null;
  commission_amount: number;
  entry_type: string;
  status: string;
  event_key: string;
  created_at: string;
};

const DEFAULT_LINES: CalcLine[] = [
  { id: 'svc-1', serviceName: 'Full Exterior & Interior Wash', price: 600, quantity: 1, ratePercent: 30 },
];

export default function AttendantCommissionsPage() {
  const supabase = getSupabaseBrowserClient();

  // Commission rule calculator (exact mirror of migration 28 arithmetic)
  const [ticketId, setTicketId] = useState('');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [lines, setLines] = useState<CalcLine[]>(DEFAULT_LINES);

  // Explicit on-demand authorised ledger review (no auto-dump of raw Supabase data on mount per Phase 2)
  const [ledgerRows, setLedgerRows] = useState<LedgerRow[] | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const grossTotal = useMemo(
    () => lines.reduce((sum, l) => sum + Math.max(0, num(l.price)) * Math.max(0, num(l.quantity, 1)), 0),
    [lines]
  );

  const effectivePaid = amountPaid.trim() === '' ? grossTotal : Math.max(0, num(amountPaid));

  const calculation = useMemo(
    () =>
      calculateCarwashCommissions(
        lines.map((l) => ({
          lineItemId: l.id,
          serviceName: l.serviceName,
          price: num(l.price),
          quantity: num(l.quantity, 1),
          ratePercent: num(l.ratePercent),
        })),
        effectivePaid
      ),
    [lines, effectivePaid]
  );

  function addLine() {
    setLines((prev) => [
      ...prev,
      { id: `svc-${Date.now()}`, serviceName: '', price: 0, quantity: 1, ratePercent: 30 },
    ]);
  }

  function updateLine(id: string, patch: Partial<CalcLine>) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  async function loadAuthorizedLedger() {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in required to review commission records.');
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_super_admin, assigned_units')
        .eq('id', user.id)
        .maybeSingle();

      const role = String(profile?.role || '').toUpperCase();
      const canReview =
        Boolean(profile?.is_super_admin) ||
        ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SUPERVISOR', 'ATTENDANT'].includes(role) ||
        (role === 'CASHIER' && (profile?.assigned_units || []).includes('CARWASH'));
      if (!canReview) {
        throw new Error('Your account is not authorised to access car wash commission reconciliation.');
      }

      let query = supabase
        .from('carwash_commission_ledger')
        .select('id, ticket_id, attendant_name, service_name, base_amount, rate, commission_amount, entry_type, status, event_key, created_at')
        .order('created_at', { ascending: false })
        .limit(500);

      if (dateFrom) query = query.gte('created_at', `${dateFrom}T00:00:00.000Z`);
      if (dateTo) query = query.lte('created_at', `${dateTo}T23:59:59.999Z`);
      if (statusFilter !== 'ALL') query = query.eq('status', statusFilter);

      const { data, error } = await query;
      if (error) throw error;
      setLedgerRows((data || []) as LedgerRow[]);
    } catch (err) {
      setLedgerError(friendlyError(err, "We couldn't load commission records right now. Please try again.", 'COMMISSIONS_LOAD'));
    } finally {
      setLedgerLoading(false);
    }
  }

  const filteredLedger = useMemo(() => {
    if (!ledgerRows) return [];
    const term = search.trim().toLowerCase();
    // Deduplicate display safety by event_key while preserving historical data.
    const seen = new Set<string>();
    return ledgerRows.filter((row) => {
      if (row.event_key) {
        if (seen.has(row.event_key)) return false;
        seen.add(row.event_key);
      }
      if (!term) return true;
      return `${row.attendant_name} ${row.service_name} ${row.ticket_id} ${row.status}`.toLowerCase().includes(term);
    });
  }, [ledgerRows, search]);

  const ledgerStats = useMemo(() => {
    const posted = filteredLedger.filter((r) => r.status === 'POSTED');
    const earned = posted.filter((r) => r.entry_type === 'EARNED').reduce((s, r) => s + num(r.commission_amount), 0);
    const reversals = posted.filter((r) => r.entry_type === 'REVERSAL').reduce((s, r) => s + num(r.commission_amount), 0);
    const pending = filteredLedger.filter((r) => r.status === 'PENDING_REVIEW').reduce((s, r) => s + num(r.commission_amount), 0);
    return { net: earned + reversals, earned, reversals, pending };
  }, [filteredLedger]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Car Wash · Commissions"
        title="Attendant Commissions"
        description="Preserves the exact proportional commission rules with cent-accurate rounding, duplicate event-key protection, and on-demand authorised reconciliation."
        icon={Banknote}
        dark
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard
          icon={Calculator}
          label="Simulated Gross"
          value={fmtKES(grossTotal)}
          sub={`${lines.length} service line(s)`}
        />
        <LightStatCard
          icon={Banknote}
          label="Eligible Paid Amount"
          value={fmtKES(Math.min(effectivePaid, grossTotal))}
          sub="Discounts allocated proportionally"
        />
        <DarkStatCard
          icon={CheckCircle2}
          label="Calculated Commission"
          value={fmtKES(calculation.total)}
          sub="carwash-v1 arithmetic"
          accent
        />
        <LightStatCard
          icon={ShieldCheck}
          label="Ledger Policy"
          value="On-Demand"
          sub="No automatic bulk dump on page load"
        />
      </div>

      {/* Commission Calculation Engine */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6A00]">Business Rules Engine</p>
            <h2 className="mt-0.5 text-base font-bold text-zinc-900">Commission Calculator & Deduplication Preview</h2>
          </div>
          <button
            type="button"
            onClick={addLine}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Service Line
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-zinc-700">
            Ticket / Order ID (for event key)
            <input
              value={ticketId}
              onChange={(e) => setTicketId(e.target.value)}
              placeholder="e.g. ORD-2026-001"
              className="mt-1.5 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00] focus:ring-2 focus:ring-[#FF6A00]/20"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Amount Paid (KES — blank uses full gross)
            <input
              type="number"
              min={0}
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder={String(grossTotal)}
              className="mt-1.5 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00] focus:ring-2 focus:ring-[#FF6A00]/20"
            />
          </label>
        </div>

        <div className="mt-4 space-y-3">
          {lines.map((line, idx) => {
            const calc = calculation.lines[idx];
            return (
              <div key={line.id} className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 lg:grid-cols-[1.6fr_110px_80px_90px_130px_40px] lg:items-end">
                <label className="block text-[11px] font-semibold text-zinc-600">
                  Service Name
                  <input
                    value={line.serviceName}
                    onChange={(e) => updateLine(line.id, { serviceName: e.target.value })}
                    placeholder="Service description"
                    className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-zinc-600">
                  Price (KES)
                  <input
                    type="number"
                    min={0}
                    value={line.price}
                    onChange={(e) => updateLine(line.id, { price: num(e.target.value) })}
                    className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-zinc-600">
                  Qty
                  <input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => updateLine(line.id, { quantity: Math.max(1, num(e.target.value, 1)) })}
                    className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>
                <label className="block text-[11px] font-semibold text-zinc-600">
                  Rate (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={line.ratePercent}
                    onChange={(e) => updateLine(line.id, { ratePercent: Math.min(100, Math.max(0, num(e.target.value))) })}
                    className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>
                <div className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">Commission</p>
                  <p className="font-mono text-sm font-bold text-[#FF6A00]">{fmtKES(calc?.commissionAmount || 0)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(line.id)}
                  aria-label="Remove line"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-400 hover:border-red-300 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {ticketId.trim() && (
                  <p className="text-[11px] text-zinc-500 lg:col-span-6">
                    Deduplication Event Key: <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-800">{buildCommissionEventKey(ticketId, line.id, 'EARNED')}</code> · Eligible Base: <strong>{fmtKES(calc?.baseAmount || 0)}</strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Authorised On-Demand Reconciliation */}
      <section className="rounded-2xl border border-[#FFEDD5] bg-[#FFF9F2] p-5 text-zinc-900 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6A00]">Administrative Reconciliation</p>
            <h2 className="mt-0.5 text-base font-bold text-zinc-900">Authorised Commission Ledger Review</h2>
            <p className="mt-1 text-xs text-zinc-600">
              Review saved commission history here whenever you need to reconcile payouts.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] font-semibold text-zinc-700">
              From
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="mt-1 block h-10 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-[#FF6A00]"
              />
            </label>
            <label className="text-[11px] font-semibold text-zinc-700">
              To
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="mt-1 block h-10 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none focus:border-[#FF6A00]"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-[#FF6A00]"
            >
              <option value="ALL">All Statuses</option>
              <option value="POSTED">POSTED</option>
              <option value="PENDING_REVIEW">PENDING_REVIEW</option>
            </select>
            <button
              type="button"
              onClick={loadAuthorizedLedger}
              disabled={ledgerLoading}
              className="min-h-[40px] rounded-xl bg-[#FF6A00] px-4 text-xs font-bold uppercase tracking-wider text-white shadow-sm shadow-orange-200 hover:bg-[#EA580C] disabled:opacity-60"
            >
              {ledgerLoading ? 'Loading…' : 'Load Authorised Ledger'}
            </button>
          </div>
        </div>

        {ledgerError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {ledgerError}
          </div>
        )}

        {ledgerRows !== null && (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[#FFEDD5] bg-white p-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-zinc-500">Net Posted</p>
                <p className="mt-1 text-xl font-bold text-[#FF6A00]">{fmtKES(ledgerStats.net)}</p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-zinc-500">Earned (Posted)</p>
                <p className="mt-1 text-xl font-bold text-zinc-900">{fmtKES(ledgerStats.earned)}</p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-zinc-500">Reversals</p>
                <p className="mt-1 text-xl font-bold text-red-600">{fmtKES(ledgerStats.reversals)}</p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-zinc-500">Pending Review</p>
                <p className="mt-1 text-xl font-bold text-[#C2410C]">{fmtKES(ledgerStats.pending)}</p>
              </div>
            </div>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by attendant, service, ticket..."
              className="h-10 w-full max-w-sm rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-[#FF6A00]"
            />

            <div className="overflow-x-auto rounded-xl border border-[#FFEDD5] bg-white shadow-sm">
              <table className="w-full min-w-[720px] text-xs">
                <thead>
                  <tr className="border-b border-[#FFEDD5] bg-[#FFF7ED] text-left text-[10px] uppercase tracking-wider text-[#C2410C]">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Attendant</th>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Base</th>
                    <th className="px-4 py-3 text-right">Commission</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                        {MESSAGES.emptyCommissions}
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map((r) => (
                      <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-[#FFF9F2]/60">
                        <td className="px-4 py-3 text-zinc-600">{fmtDate(r.created_at)}</td>
                        <td className="px-4 py-3 font-medium text-zinc-900">{r.attendant_name}</td>
                        <td className="px-4 py-3 text-zinc-700">{r.service_name}</td>
                        <td className="px-4 py-3 text-zinc-500">{r.entry_type}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.status === 'POSTED' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#FFF7ED] text-[#C2410C]'}`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-zinc-700">{fmtKES(num(r.base_amount))}</td>
                        <td className={`px-4 py-3 text-right font-bold tabular-nums ${num(r.commission_amount) < 0 ? 'text-red-600' : 'text-[#FF6A00]'}`}>
                          {fmtKES(num(r.commission_amount))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
