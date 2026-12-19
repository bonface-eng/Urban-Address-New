'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, Download, Lock, Plus, RefreshCcw, Search, Wallet } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fmtKES, fmtDate, num } from '@/lib/utils';
import { friendlyError } from '@/lib/messages';
import { ADMIN_STAFF_ROLES } from '@/lib/feature-access';
import { DarkStatCard, LightStatCard, PageHeader } from '@/components/ui/page-header';

type StaffMember = {
  id: string;
  uid: string;
  display_name: string;
  email: string;
  role: string;
  base_salary: number | null;
  mpesa_number: string | null;
  status: string | null;
};

type JobRow = {
  id: string;
  attendant_id: string;
  commission: number | null;
  commission_reversed_amount: number | null;
  tip: number | null;
  status: string;
  commission_verified: boolean;
  timestamp_ms: number | null;
};

type AdvanceRow = {
  id: string;
  user_id?: string | null;
  user_name?: string | null;
  amount: number;
  reason?: string | null;
  status?: string | null;
  created_at?: string | null;
};

type PeriodPreset = 'MONTH' | 'WEEK' | 'ALL';

const toCents = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100);
const fromCents = (c: number) => c / 100;

export default function PayrollPage() {
  const supabase = getSupabaseBrowserClient();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [advances, setAdvances] = useState<AdvanceRow[]>([]);
  const [period, setPeriod] = useState<PeriodPreset>('MONTH');
  const [search, setSearch] = useState('');

  // Record salary advance dialog state
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advUserId, setAdvUserId] = useState('');
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [savingAdv, setSavingAdv] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadPayroll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAuthorized(false);
        return;
      }
      const { data: me } = await supabase
        .from('profiles')
        .select('role, is_super_admin')
        .eq('id', user.id)
        .maybeSingle();

      const role = String(me?.role || '').toUpperCase();
      if (!me?.is_super_admin && !ADMIN_STAFF_ROLES.has(role)) {
        setAuthorized(false);
        setLoading(false);
        return;
      }
      setAuthorized(true);

      const [staffRes, jobsRes, advRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, uid, display_name, email, role, base_salary, mpesa_number, status')
          .neq('role', 'CLIENT')
          .order('display_name', { ascending: true })
          .limit(500),
        supabase
          .from('carwash_jobs')
          .select('id, attendant_id, commission, commission_reversed_amount, tip, status, commission_verified, timestamp_ms')
          .eq('status', 'COMPLETED')
          .eq('commission_verified', true)
          .limit(2000),
        supabase.from('salary_advances').select('*').order('created_at', { ascending: false }).limit(500),
      ]);

      if (staffRes.error) throw staffRes.error;
      setStaff((staffRes.data || []) as StaffMember[]);
      setJobs((jobsRes.data || []) as JobRow[]);
      setAdvances((advRes.data || []) as AdvanceRow[]);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load payroll right now. Please try again.", 'PAYROLL_LOAD'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  const rows = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86_400_000;
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const term = search.trim().toLowerCase();

    const periodJobs = jobs.filter((j) => {
      const t = num(j.timestamp_ms);
      if (period === 'WEEK') return t >= weekAgo;
      if (period === 'MONTH') return t >= monthStart;
      return true;
    });

    return staff
      .map((member) => {
        const memberJobs = periodJobs.filter(
          (j) => j.attendant_id === member.id || j.attendant_id === member.uid || j.attendant_id === member.display_name
        );
        const memberAdvances = advances.filter((a) => a.user_id === member.id || a.user_id === member.uid);

        const isAttendant = String(member.role || '').toUpperCase() === 'ATTENDANT';
        const baseCents = isAttendant ? 0 : toCents(num(member.base_salary));
        const commCents = memberJobs.reduce(
          (s, j) => s + Math.max(0, toCents(num(j.commission) - num(j.commission_reversed_amount))),
          0
        );
        const tipsCents = memberJobs.reduce((s, j) => s + toCents(num(j.tip)), 0);
        const advCents = memberAdvances.reduce((s, a) => s + toCents(num(a.amount)), 0);
        const netCents = baseCents + commCents + tipsCents - advCents;

        return {
          ...member,
          jobCount: memberJobs.length,
          baseSalary: fromCents(baseCents),
          commissions: fromCents(commCents),
          tips: fromCents(tipsCents),
          deductions: fromCents(advCents),
          netPay: fromCents(netCents),
        };
      })
      .filter((r) => !term || `${r.display_name} ${r.email} ${r.role}`.toLowerCase().includes(term));
  }, [staff, jobs, advances, period, search]);

  const totals = useMemo(() => {
    const base = fromCents(rows.reduce((s, r) => s + toCents(r.baseSalary), 0));
    const comm = fromCents(rows.reduce((s, r) => s + toCents(r.commissions), 0));
    const tips = fromCents(rows.reduce((s, r) => s + toCents(r.tips), 0));
    const ded = fromCents(rows.reduce((s, r) => s + toCents(r.deductions), 0));
    const net = fromCents(rows.reduce((s, r) => s + toCents(r.netPay), 0));
    return { base, comm, tips, ded, net };
  }, [rows]);

  function exportCsv() {
    const header = ['Employee', 'Email', 'Role', 'Base Salary', 'Commissions', 'Tips', 'Advances/Deductions', 'Net Payable', 'Verified Jobs'];
    const body = rows.map((r) => [
      r.display_name,
      r.email,
      r.role,
      r.baseSalary,
      r.commissions,
      r.tips,
      r.deductions,
      r.netPay,
      r.jobCount,
    ]);
    const csv = [header, ...body].map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urban-auto-express-payroll-${period.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function recordAdvance(e: React.FormEvent) {
    e.preventDefault();
    const amt = num(advAmount);
    if (!advUserId || amt <= 0) return;
    setSavingAdv(true);
    setError(null);
    setStatusMsg(null);
    try {
      const member = staff.find((s) => s.id === advUserId);
      const { error: insErr } = await supabase.from('salary_advances').insert({
        user_id: advUserId,
        user_name: member?.display_name || 'Staff',
        amount: amt,
        reason: advReason.trim() || 'Salary advance',
        timestamp_ms: Date.now(),
      });
      if (insErr) throw insErr;
      setStatusMsg(`Recorded KES ${amt.toLocaleString('en-KE')} advance for ${member?.display_name || 'staff member'}.`);
      setShowAdvanceModal(false);
      setAdvUserId('');
      setAdvAmount('');
      setAdvReason('');
      loadPayroll();
    } catch (err) {
      setError(friendlyError(err, "We couldn't record this salary advance. Please try again.", 'PAYROLL_ADVANCE'));
    } finally {
      setSavingAdv(false);
    }
  }

  if (authorized === false) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Sales & Finance"
          title="Staff Payroll"
          description="Protected module restricted to authorised administrators and managers."
          icon={Lock}
          dark
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Payroll records are restricted to authorised management. Ask an administrator if you need access.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales & Finance · Restricted"
        title="Staff Payroll"
        description="Calculates employee base salaries, verified commissions, tips, and recorded advances using exact cent-level arithmetic."
        icon={Wallet}
        dark
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanceModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-white px-3.5 text-xs font-bold uppercase tracking-wider text-[#C2410C] hover:bg-[#FFF7ED]"
            >
              <Plus className="h-3.5 w-3.5" /> Record Advance
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={rows.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FF6A00] px-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        }
      />

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {statusMsg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{statusMsg}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DarkStatCard icon={Wallet} label="Base Salaries" value={fmtKES(totals.base)} sub={`${rows.length} staff records`} />
        <LightStatCard icon={Banknote} label="Commissions + Tips" value={fmtKES(totals.comm + totals.tips)} sub={`Comm ${fmtKES(totals.comm)} · Tips ${fmtKES(totals.tips)}`} />
        <LightStatCard icon={Banknote} label="Advances / Deductions" value={fmtKES(totals.ded)} sub={`${advances.length} recorded advance(s)`} />
        <DarkStatCard icon={Wallet} label="Net Payable" value={fmtKES(totals.net)} sub="Exact cent-verified total" accent />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['MONTH', 'WEEK', 'ALL'] as PeriodPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[38px] rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${
                period === p ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
              }`}
            >
              {p === 'MONTH' ? 'This Month' : p === 'WEEK' ? 'Last 7 Days' : 'All Verified'}
            </button>
          ))}
          <button
            type="button"
            onClick={loadPayroll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCcw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or role..."
            className="h-10 w-full rounded-xl border border-zinc-200 pl-9 pr-3 text-sm outline-none focus:border-[#FF6A00]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3 text-right">Base Salary</th>
                <th className="px-5 py-3 text-right">Commissions</th>
                <th className="px-5 py-3 text-right">Tips</th>
                <th className="px-5 py-3 text-right">Deductions</th>
                <th className="px-5 py-3 text-right">Net Payable</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-zinc-500">Loading payroll records…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-zinc-500">No matching staff payroll records found.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/70">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-zinc-900">{r.display_name || '—'}</p>
                      <p className="text-[11px] text-zinc-400">{r.email}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                        {r.role}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-zinc-700">{fmtKES(r.baseSalary)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-zinc-700">{fmtKES(r.commissions)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-zinc-700">{fmtKES(r.tips)}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-red-600">{r.deductions > 0 ? `-${fmtKES(r.deductions)}` : 'KES 0'}</td>
                    <td className={`px-5 py-3 text-right font-bold tabular-nums ${r.netPay < 0 ? 'text-red-700' : 'text-zinc-900'}`}>
                      {fmtKES(r.netPay)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {advances.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-100 px-5 py-4">
            <h2 className="text-sm font-bold text-zinc-900">Recent Salary Advances</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {advances.slice(0, 10).map((a) => (
                  <tr key={a.id} className="border-b border-zinc-100 last:border-0">
                    <td className="px-5 py-3 font-medium text-zinc-900">{a.user_name || '—'}</td>
                    <td className="px-5 py-3 text-zinc-600">{a.reason || 'Advance'}</td>
                    <td className="px-5 py-3 text-zinc-500">{fmtDate(a.created_at)}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-red-600">-{fmtKES(num(a.amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Record salary advance">
          <form onSubmit={recordAdvance} className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-zinc-900">Record Salary Advance</h3>
            <label className="block text-xs font-semibold text-zinc-700">
              Staff Member
              <select required value={advUserId} onChange={(e) => setAdvUserId(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm">
                <option value="">Select staff member</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.display_name} ({s.role})</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-zinc-700">
              Amount (KES)
              <input required type="number" min={1} value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-zinc-700">
              Reason
              <input value={advReason} onChange={(e) => setAdvReason(e.target.value)} placeholder="e.g. Mid-month advance" className="mt-1 h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdvanceModal(false)} className="min-h-[40px] rounded-xl border border-zinc-200 px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">Cancel</button>
              <button type="submit" disabled={savingAdv} className="min-h-[40px] rounded-xl bg-[#FF6A00] px-4 text-xs font-bold text-white hover:bg-[#EA580C] disabled:opacity-50">
                {savingAdv ? 'Saving…' : 'Save Advance'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
