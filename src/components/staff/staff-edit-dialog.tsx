'use client';

import { useEffect, useMemo, useState } from 'react';
import { KeyRound, RefreshCcw, ShieldAlert, X } from 'lucide-react';
import {
  ALLOWED_PAY_FREQUENCIES,
  ALLOWED_STAFF_ROLES,
  ALLOWED_UNITS,
  buildChangeSummary,
  type AccountStatusValue,
  type PayFrequency,
} from '@/lib/staff-validation';
import { MESSAGES } from '@/lib/messages';

export interface StaffProfileItem {
  id: string;
  display_name: string | null;
  email: string;
  role: string;
  status: string | null;
  account_type: string;
  phone_number: string | null;
  assigned_units: string[] | null;
  approval_status: string | null;
  disabled: boolean | null;
  // Present ONLY when fetched by an admin:
  base_salary?: number | null;
  pay_frequency?: string | null;
  commission_rate_override?: number | null;
  start_date?: string | null;
  admin_notes?: string | null;
}

interface Props {
  open: boolean;
  member: StaffProfileItem | null;
  isSelf: boolean;
  payFieldsAvailable: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function resolveInitialStatus(member: StaffProfileItem): AccountStatusValue {
  if (member.disabled) return 'suspended';
  const ap = String(member.approval_status || '').toLowerCase();
  if (ap === 'pending') return 'pending';
  if (ap === 'rejected') return 'rejected';
  const st = String(member.status || '').toLowerCase();
  if (st === 'suspended') return 'suspended';
  return 'active';
}

export function StaffEditDialog({
  open,
  member,
  isSelf,
  payFieldsAvailable,
  onClose,
  onSaved,
}: Props) {
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('ATTENDANT');
  const [status, setStatus] = useState<AccountStatusValue>('active');
  const [units, setUnits] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState('');
  const [payFrequency, setPayFrequency] = useState<PayFrequency>('MONTHLY');
  const [commissionRate, setCommissionRate] = useState('');
  const [startDate, setStartDate] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  const [step, setStep] = useState<'FORM' | 'CONFIRM'>('FORM');
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!member) return;
    setDisplayName(member.display_name || '');
    setPhone(member.phone_number || '');
    setRole(String(member.role || 'ATTENDANT').toUpperCase());
    setStatus(resolveInitialStatus(member));
    setUnits(Array.isArray(member.assigned_units) ? [...member.assigned_units] : []);
    setBaseSalary(member.base_salary != null ? String(member.base_salary) : '');
    setPayFrequency(
      (ALLOWED_PAY_FREQUENCIES as readonly string[]).includes(String(member.pay_frequency || '').toUpperCase())
        ? (String(member.pay_frequency).toUpperCase() as PayFrequency)
        : 'MONTHLY',
    );
    setCommissionRate(
      member.commission_rate_override != null ? String(member.commission_rate_override) : '',
    );
    setStartDate(member.start_date || '');
    setAdminNotes(member.admin_notes || '');
    setStep('FORM');
    setError(null);
    setNotice(null);
  }, [member]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  const changes = useMemo(() => {
    if (!member) return [];
    return buildChangeSummary(
      {
        display_name: member.display_name || '',
        phone_number: member.phone_number || null,
        role: String(member.role || '').toUpperCase(),
        account_status: resolveInitialStatus(member),
        assigned_units: member.assigned_units || [],
        base_salary: member.base_salary ?? null,
        pay_frequency: String(member.pay_frequency || 'MONTHLY').toUpperCase(),
        commission_rate_override: member.commission_rate_override ?? null,
        start_date: member.start_date || null,
        admin_notes: member.admin_notes || null,
      },
      {
        display_name: displayName.trim(),
        phone_number: phone.trim() || null,
        role,
        account_status: status,
        assigned_units: units,
        base_salary: baseSalary.trim() === '' ? null : Number(baseSalary),
        pay_frequency: payFrequency,
        commission_rate_override: commissionRate.trim() === '' ? null : Number(commissionRate),
        start_date: startDate || null,
        admin_notes: adminNotes.trim() || null,
      },
    );
  }, [member, displayName, phone, role, status, units, baseSalary, payFrequency, commissionRate, startDate, adminNotes]);

  if (!open || !member) return null;

  function toggleUnit(u: string) {
    setUnits((prev) => (prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]));
  }

  function proceedToConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (displayName.trim().length < 2) {
      setError('Enter a full name (at least 2 characters).');
      return;
    }
    if (changes.length === 0) {
      setNotice('No changes made yet.');
      return;
    }
    setStep('CONFIRM');
  }

  async function commitSave() {
    if (!member || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/staff/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: member.id,
          display_name: displayName.trim(),
          phone_number: phone.trim() || null,
          role,
          account_status: status,
          assigned_units: units,
          base_salary: baseSalary.trim() === '' ? null : Number(baseSalary),
          pay_frequency: payFrequency,
          commission_rate_override: commissionRate.trim() === '' ? null : Number(commissionRate),
          start_date: startDate || null,
          admin_notes: adminNotes.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!res.ok) {
        setError(body?.error || MESSAGES.saveFailed);
        setStep('FORM');
        return;
      }
      onSaved(body?.message || MESSAGES.staffSaved);
    } catch {
      setError(MESSAGES.network);
      setStep('FORM');
    } finally {
      setSaving(false);
    }
  }

  async function sendPasswordReset() {
    if (!member || sendingReset) return;
    setSendingReset(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/staff/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: member.id, email: member.email }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!res.ok) {
        setError(body?.error || "We couldn't send the password reset email right now.");
        return;
      }
      setNotice(body?.message || MESSAGES.passwordResetSent);
    } catch {
      setError(MESSAGES.network);
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <div
      className="app-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/40 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${member.display_name || member.email}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="app-modal-panel flex max-h-[min(92dvh,900px)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_28px_90px_-24px_rgba(15,23,42,0.42)]">
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-zinc-900">
              {step === 'CONFIRM' ? 'Confirm Changes' : 'Edit Team Member'}
            </h3>
            <p className="truncate text-xs text-zinc-500">{member.email}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close edit staff dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-[#FFF7ED]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === 'CONFIRM' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex items-start gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF9F2] p-4 text-xs text-zinc-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A00]" />
                <p>Review the changes below before saving. Every update is recorded for security.</p>
              </div>
              <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
                {changes.map((c) => (
                  <div key={c.field} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <span className="font-bold text-zinc-800">{c.field}</span>
                    <span className="text-zinc-500">
                      <span className="line-through">{c.from}</span>
                      {' → '}
                      <strong className="text-[#C2410C]">{c.to}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-white px-5 py-3.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep('FORM')}
                className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-zinc-50"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void commitSave()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C] disabled:opacity-60"
              >
                {saving && <RefreshCcw className="h-4 w-4 animate-spin" />}
                {saving ? 'Saving…' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={proceedToConfirm} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {error && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
              {notice && (
                <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  {notice}
                </div>
              )}

              {isSelf && (
                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2.5 text-xs text-[#C2410C]">
                  You are editing your own account. Demoting or suspending yourself is blocked for safety.
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Full Name
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>

                <label className="block text-xs font-semibold text-zinc-700">
                  Phone Number
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm outline-none focus:border-[#FF6A00]"
                  />
                </label>

                <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
                  Email Address (read-only)
                  <input
                    readOnly
                    value={member.email}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-[#FAF9F7] px-3 text-sm text-zinc-500"
                  />
                </label>

                <label className="block text-xs font-semibold text-zinc-700">
                  Role
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
                  >
                    {ALLOWED_STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-zinc-700">
                  Account Status
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AccountStatusValue)}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
                  >
                    <option value="active">Active / Approved</option>
                    <option value="pending">Pending Approval</option>
                    <option value="suspended">Suspended</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-zinc-700">Assigned Departments</span>
                <div className="flex flex-wrap gap-2">
                  {ALLOWED_UNITS.map((u) => {
                    const checked = units.includes(u);
                    return (
                      <label
                        key={u}
                        className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition ${
                          checked
                            ? 'border-[#FF6A00] bg-[#FFF7ED] text-[#C2410C]'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleUnit(u)}
                          className="accent-[#FF6A00]"
                        />
                        {u === 'STORE' ? 'Retail Shop' : u === 'CARWASH' ? 'Car Wash' : 'Lounge'}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#FFEDD5] bg-[#FFF9F2] p-4 space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C]">
                    Pay & Compensation (Admin Only · KES)
                  </p>
                  {!payFieldsAvailable && (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Extended pay fields (frequency, rate override, start date, notes) will be stored once enabled.
                    </p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Base Salary (KES)
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm tabular-nums outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Pay Frequency
                    <select
                      value={payFrequency}
                      onChange={(e) => setPayFrequency(e.target.value as PayFrequency)}
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
                    >
                      <option value="MONTHLY">Monthly</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="DAILY">Daily</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Commission Rate Override (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={commissionRate}
                      onChange={(e) => setCommissionRate(e.target.value)}
                      placeholder="Default service rate"
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm tabular-nums outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Start Date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
                    Admin Notes
                    <textarea
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Internal staff notes..."
                      className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#FF6A00]"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3.5">
                <div>
                  <p className="text-xs font-bold text-zinc-900">Password Reset</p>
                  <p className="text-[11px] text-zinc-500">Sends a secure reset link to their email address.</p>
                </div>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void sendPasswordReset()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-white px-3.5 text-xs font-bold text-[#C2410C] hover:bg-[#FFF7ED] disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#FF6A00]" />
                  {sendingReset ? 'Sending…' : 'Send Password Reset Email'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-white px-5 py-3.5">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C] disabled:opacity-60"
              >
                Review Changes
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
