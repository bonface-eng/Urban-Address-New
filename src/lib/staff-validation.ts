/**
 * Pure validation, diff summary, and safety guards for Admin Staff Editing.
 */

export const ALLOWED_STAFF_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SUPERVISOR',
  'CASHIER',
  'STOREKEEPER',
  'ATTENDANT',
  'KITCHEN',
  'CLIENT',
] as const;

export const ALLOWED_PAY_FREQUENCIES = ['MONTHLY', 'WEEKLY', 'DAILY'] as const;
export type PayFrequency = (typeof ALLOWED_PAY_FREQUENCIES)[number];

export const ALLOWED_ACCOUNT_STATUSES = ['active', 'suspended', 'pending', 'rejected'] as const;
export type AccountStatusValue = (typeof ALLOWED_ACCOUNT_STATUSES)[number];

export const ALLOWED_UNITS = ['LOUNGE', 'STORE', 'CARWASH'] as const;

export const MAX_SALARY_KES = 10_000_000;

export const ADMIN_PROTECTION_ROLES = new Set(['SUPER_ADMIN', 'ADMIN']);

export interface StaffEditPayload {
  id: string;
  display_name: string;
  phone_number: string | null;
  role: string;
  account_status: AccountStatusValue;
  assigned_units: string[];
  base_salary: number | null;
  pay_frequency: PayFrequency;
  commission_rate_override: number | null;
  start_date: string | null;
  admin_notes: string | null;
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

export function validateStaffEdit(raw: Record<string, unknown>): {
  ok: true;
  data: StaffEditPayload;
} | {
  ok: false;
  error: string;
} {
  const id = String(raw.id || '').trim();
  const display_name = String(raw.display_name || '').trim();
  const phoneRaw = String(raw.phone_number || '').trim();
  const phone_number = phoneRaw || null;
  const role = String(raw.role || '').trim().toUpperCase();
  const statusRaw = String(raw.account_status || 'active').trim().toLowerCase() as AccountStatusValue;
  const unitsRaw = Array.isArray(raw.assigned_units) ? raw.assigned_units : [];
  const assigned_units = Array.from(
    new Set(
      unitsRaw
        .map((u) => String(u || '').trim().toUpperCase())
        .filter((u) => (ALLOWED_UNITS as readonly string[]).includes(u)),
    ),
  );

  const salaryRaw = raw.base_salary;
  const base_salary =
    salaryRaw === null || salaryRaw === undefined || salaryRaw === '' ? null : Number(salaryRaw);
  const freqRaw = String(raw.pay_frequency || 'MONTHLY').trim().toUpperCase() as PayFrequency;
  const rateRaw = raw.commission_rate_override;
  const commission_rate_override =
    rateRaw === null || rateRaw === undefined || rateRaw === '' ? null : Number(rateRaw);
  const startRaw = String(raw.start_date || '').trim();
  const start_date = startRaw || null;
  const notesRaw = String(raw.admin_notes || '').trim();
  const admin_notes = notesRaw || null;

  if (!id) return { ok: false, error: 'Missing team member reference.' };
  if (!display_name || display_name.length < 2 || display_name.length > 120) {
    return { ok: false, error: 'Enter a full name (2 to 120 characters).' };
  }
  if (phone_number && !isValidPhone(phone_number)) {
    return { ok: false, error: 'Enter a valid phone number (7 to 15 digits).' };
  }
  if (!(ALLOWED_STAFF_ROLES as readonly string[]).includes(role)) {
    return { ok: false, error: 'Choose a valid role.' };
  }
  if (!(ALLOWED_ACCOUNT_STATUSES as readonly string[]).includes(statusRaw)) {
    return { ok: false, error: 'Choose a valid account status.' };
  }
  if (base_salary !== null && (!Number.isFinite(base_salary) || base_salary < 0 || base_salary > MAX_SALARY_KES)) {
    return { ok: false, error: 'Salary must be a non-negative amount up to KES 10,000,000.' };
  }
  if (!(ALLOWED_PAY_FREQUENCIES as readonly string[]).includes(freqRaw)) {
    return { ok: false, error: 'Choose Monthly, Weekly, or Daily pay frequency.' };
  }
  if (
    commission_rate_override !== null &&
    (!Number.isFinite(commission_rate_override) || commission_rate_override < 0 || commission_rate_override > 100)
  ) {
    return { ok: false, error: 'Commission rate must be between 0% and 100%.' };
  }
  if (start_date && !/^\d{4}-\d{2}-\d{2}$/.test(start_date)) {
    return { ok: false, error: 'Enter a valid start date (YYYY-MM-DD).' };
  }
  if (admin_notes && admin_notes.length > 1000) {
    return { ok: false, error: 'Notes must be under 1,000 characters.' };
  }

  return {
    ok: true,
    data: {
      id,
      display_name,
      phone_number,
      role,
      account_status: statusRaw,
      assigned_units,
      base_salary,
      pay_frequency: freqRaw,
      commission_rate_override,
      start_date,
      admin_notes,
    },
  };
}

/** Prevents admins from demoting/suspending themselves or the last active admin/super admin. */
export function checkAdminSafety(input: {
  actorId: string;
  targetId: string;
  targetCurrentRole: string;
  targetCurrentlyDisabled: boolean;
  nextRole: string;
  nextStatus: AccountStatusValue;
  activeAdminCount: number;
}): { ok: true } | { ok: false; error: string } {
  const curRole = input.targetCurrentRole.toUpperCase();
  const nxtRole = input.nextRole.toUpperCase();
  const isDemoting = ADMIN_PROTECTION_ROLES.has(curRole) && !ADMIN_PROTECTION_ROLES.has(nxtRole);
  const isDisabling = input.nextStatus === 'suspended' || input.nextStatus === 'rejected';

  if (input.actorId === input.targetId && (isDemoting || isDisabling)) {
    return { ok: false, error: "You can't demote or suspend your own account." };
  }

  const targetWasActiveAdmin =
    ADMIN_PROTECTION_ROLES.has(curRole) && !input.targetCurrentlyDisabled;
  if (targetWasActiveAdmin && (isDemoting || isDisabling) && input.activeAdminCount <= 1) {
    return {
      ok: false,
      error: "You can't demote or suspend the last active administrator.",
    };
  }

  return { ok: true };
}

export function buildChangeSummary(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Array<{ field: string; from: string; to: string }> {
  const labels: Record<string, string> = {
    display_name: 'Full name',
    phone_number: 'Phone',
    role: 'Role',
    account_status: 'Status',
    assigned_units: 'Departments',
    base_salary: 'Base salary (KES)',
    pay_frequency: 'Pay frequency',
    commission_rate_override: 'Commission rate (%)',
    start_date: 'Start date',
    admin_notes: 'Notes',
  };
  const fmt = (v: unknown): string => {
    if (Array.isArray(v)) return v.length ? v.join(', ') : 'None';
    if (v === null || v === undefined || v === '') return '—';
    return String(v);
  };
  const changes: Array<{ field: string; from: string; to: string }> = [];
  for (const key of Object.keys(labels)) {
    const f = fmt(before[key]);
    const t = fmt(after[key]);
    if (f !== t) changes.push({ field: labels[key], from: f, to: t });
  }
  return changes;
}
