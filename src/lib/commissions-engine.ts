/**
 * Pure, typed aggregation engine for Attendant Commissions & Payslips.
 *
 * Exact mirror of the old repo's rules:
 * - Money source of truth for commission is `carwash_commission_ledger` (status = 'POSTED'),
 *   deduplicated by `id` or natural key `(ticket_id, line_item_id, attendant_id, entry_type, event_key)`.
 * - Reversal rows carry negative amounts and reduce earned commission once.
 * - `PENDING_REVIEW` rows are counted as warnings and excluded from earned totals.
 * - `carwash_jobs` (status = 'COMPLETED', deduplicated by `order_id | service`) supply
 *   qualifying sales revenue, tips, and plate/vehicle details.
 * - Total Pay = Commission + Tips (exact integer-cent arithmetic).
 */

export interface LedgerEntryInput {
  id?: string | null;
  ticket_id: string;
  line_item_id?: string | null;
  attendant_id: string;
  attendant_name?: string | null;
  service_name?: string | null;
  base_amount?: number | string | null;
  rate?: number | string | null;
  commission_amount?: number | string | null;
  entry_type?: string | null;
  event_key?: string | null;
  status?: string | null;
  created_at?: string | number | null;
}

export interface CarwashJobInput {
  id?: string | null;
  order_id?: string | null;
  attendant_id?: string | null;
  attendant_name?: string | null;
  plate_number?: string | null;
  vehicle_make?: string | null;
  vehicle_model?: string | null;
  service?: string | null;
  price?: number | string | null;
  tip?: number | string | null;
  commission?: number | string | null;
  status?: string | null;
  timestamp_ms?: number | string | null;
  created_at?: string | null;
}

export interface AttendantProfileInput {
  id: string;
  uid?: string | null;
  display_name?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
  disabled?: boolean | null;
}

export interface EarningDetailRow {
  key: string;
  kind: 'COMMISSION' | 'TIP' | 'REVERSAL';
  ticketId: string;
  dateMs: number;
  plate: string;
  vehicleType: string;
  serviceName: string;
  servicePrice: number;
  ratePercent: number | null;
  commissionEarned: number;
  tipEarned: number;
}

export interface AttendantSummaryRow {
  attendantId: string;
  displayName: string;
  email: string;
  accountStatus: string;
  revenue: number;
  commission: number;
  tips: number;
  totalPay: number;
  jobCount: number;
  pendingReviewCount: number;
  details: EarningDetailRow[];
}

export interface CommissionsSummaryResult {
  rows: AttendantSummaryRow[];
  totals: {
    revenue: number;
    commission: number;
    tips: number;
    payVolume: number;
    staffCount: number;
    jobCount: number;
    pendingReviewCount: number;
  };
  mismatchNote: string | null;
}

const toCents = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

const fromCents = (c: number): number => c / 100;

const toEpochMs = (v: unknown): number => {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const asNum = Number(v);
  if (Number.isFinite(asNum) && asNum > 1_000_000_000) {
    return asNum < 10_000_000_000 ? asNum * 1000 : asNum;
  }
  const parsed = Date.parse(String(v));
  return Number.isFinite(parsed) ? parsed : 0;
};

const norm = (s: string | null | undefined): string =>
  String(s || '').trim().toLowerCase();

function detectVehicleType(make: string | null | undefined, model: string | null | undefined, service: string | null | undefined): string {
  const combined = `${make || ''} ${model || ''} ${service || ''}`;
  if (/motorbike|motorcycle|boda|bike/i.test(combined)) return 'Motorbike';
  if (/carpet|rug/i.test(combined)) return 'Carpet';
  if (make || model) return [make, model].filter(Boolean).join(' ').trim();
  return 'Vehicle';
}

export function buildCommissionsSummary(input: {
  staff: AttendantProfileInput[];
  ledger: LedgerEntryInput[];
  jobs: CarwashJobInput[];
  ordersById?: Record<string, { plate_number?: string | null; vehicle_make?: string | null; vehicle_model?: string | null }>;
  periodStartMs?: number | null;
  periodEndMs?: number | null;
}): CommissionsSummaryResult {
  const inPeriod = (ms: number): boolean => {
    if (input.periodStartMs != null && ms < input.periodStartMs) return false;
    if (input.periodEndMs != null && ms > input.periodEndMs) return false;
    return true;
  };

  // Deduplicate ledger rows
  const seenLedger = new Set<string>();
  const ledger: LedgerEntryInput[] = [];
  for (const row of input.ledger || []) {
    const key = row.id
      ? `id:${row.id}`
      : `${row.ticket_id}|${row.line_item_id || ''}|${row.attendant_id}|${row.entry_type || ''}|${row.event_key || ''}`;
    if (seenLedger.has(key)) continue;
    seenLedger.add(key);
    const ms = toEpochMs(row.created_at);
    if (input.periodStartMs != null || input.periodEndMs != null) {
      if (!ms || !inPeriod(ms)) continue;
    }
    ledger.push(row);
  }

  // Deduplicate completed jobs by order_id | service
  const seenJobs = new Set<string>();
  const completedJobs: CarwashJobInput[] = [];
  for (const job of input.jobs || []) {
    if (String(job.status || '').toUpperCase() !== 'COMPLETED') continue;
    const ms = toEpochMs(job.timestamp_ms) || toEpochMs(job.created_at);
    if (input.periodStartMs != null || input.periodEndMs != null) {
      if (!ms || !inPeriod(ms)) continue;
    }
    const key = `${job.order_id || job.id || ''}|${job.service || ''}`;
    if (seenJobs.has(key)) continue;
    seenJobs.add(key);
    completedJobs.push(job);
  }

  const jobMetaByTicketService = new Map<string, CarwashJobInput>();
  for (const job of completedJobs) {
    jobMetaByTicketService.set(`${job.order_id || job.id || ''}|${norm(job.service)}`, job);
  }

  // Build attendant buckets seeded from staff list so active attendants with zero jobs still show
  type Bucket = {
    attendantId: string;
    displayName: string;
    email: string;
    accountStatus: string;
    aliases: Set<string>;
    normName: string;
    revenueCents: number;
    commissionCents: number;
    tipsCents: number;
    pendingReviewCount: number;
    tickets: Set<string>;
    details: EarningDetailRow[];
  };

  const buckets = new Map<string, Bucket>();
  const aliasToId = new Map<string, string>();
  const nameToId = new Map<string, string>();

  const registerBucket = (
    id: string,
    name: string,
    email: string,
    status: string,
    uid?: string | null,
  ): Bucket => {
    const cleanId = String(id || '').trim();
    if (buckets.has(cleanId)) return buckets.get(cleanId)!;
    const cleanName = String(name || '').trim() || email || 'Team Member';
    const b: Bucket = {
      attendantId: cleanId,
      displayName: cleanName,
      email: String(email || '').trim(),
      accountStatus: status,
      aliases: new Set([cleanId]),
      normName: norm(cleanName),
      revenueCents: 0,
      commissionCents: 0,
      tipsCents: 0,
      pendingReviewCount: 0,
      tickets: new Set(),
      details: [],
    };
    if (uid) {
      b.aliases.add(String(uid).trim());
      aliasToId.set(String(uid).trim(), cleanId);
    }
    aliasToId.set(cleanId, cleanId);
    if (b.normName) nameToId.set(b.normName, cleanId);
    buckets.set(cleanId, b);
    return b;
  };

  for (const s of input.staff || []) {
    const status = s.disabled ? 'Suspended' : String(s.status || 'Active');
    registerBucket(s.id, s.display_name || s.email || 'Team Member', s.email || '', status, s.uid);
  }

  const resolveBucket = (attId?: string | null, attName?: string | null): Bucket | null => {
    const cid = String(attId || '').trim();
    if (cid && aliasToId.has(cid)) return buckets.get(aliasToId.get(cid)!) || null;
    const cname = norm(attName);
    if (cname && nameToId.has(cname)) return buckets.get(nameToId.get(cname)!) || null;
    if (cid) return registerBucket(cid, attName || cid, '', 'Active');
    if (cname) return registerBucket(cname, attName || cname, '', 'Active');
    return null;
  };

  // Apply ledger rows (money source of truth for commission)
  for (const entry of ledger) {
    const bucket = resolveBucket(entry.attendant_id, entry.attendant_name);
    if (!bucket) continue;
    const status = String(entry.status || '').toUpperCase();
    if (status === 'PENDING_REVIEW') {
      bucket.pendingReviewCount += 1;
      continue;
    }
    if (status !== 'POSTED') continue;

    const commCents = toCents(entry.commission_amount);
    const isReversal = String(entry.entry_type || '').toUpperCase() === 'REVERSAL' || commCents < 0;
    bucket.commissionCents += commCents;
    if (entry.ticket_id) bucket.tickets.add(String(entry.ticket_id));

    const matchedJob = jobMetaByTicketService.get(`${entry.ticket_id}|${norm(entry.service_name)}`);
    const ordMeta = input.ordersById?.[entry.ticket_id];
    const plate = matchedJob?.plate_number || ordMeta?.plate_number || '';
    const vehicleType = detectVehicleType(
      matchedJob?.vehicle_make || ordMeta?.vehicle_make,
      matchedJob?.vehicle_model || ordMeta?.vehicle_model,
      entry.service_name || matchedJob?.service,
    );

    bucket.details.push({
      key: `led:${entry.id || `${entry.ticket_id}:${entry.line_item_id || ''}:${entry.event_key || ''}`}`,
      kind: isReversal ? 'REVERSAL' : 'COMMISSION',
      ticketId: String(entry.ticket_id || ''),
      dateMs: toEpochMs(entry.created_at),
      plate,
      vehicleType,
      serviceName: entry.service_name || 'Car Wash service',
      servicePrice: fromCents(toCents(matchedJob?.price ?? entry.base_amount)),
      ratePercent: entry.rate === null || entry.rate === undefined ? null : Number(entry.rate),
      commissionEarned: fromCents(commCents),
      tipEarned: 0,
    });
  }

  // Apply completed jobs (revenue, tips, distinct tickets)
  for (const job of completedJobs) {
    const bucket = resolveBucket(job.attendant_id, job.attendant_name);
    if (!bucket) continue;
    bucket.revenueCents += toCents(job.price);
    const tipCents = toCents(job.tip);
    const ticket = String(job.order_id || job.id || '');
    if (ticket) bucket.tickets.add(ticket);

    if (tipCents > 0) {
      bucket.tipsCents += tipCents;
      const ordMeta = ticket ? input.ordersById?.[ticket] : undefined;
      bucket.details.push({
        key: `tip:${job.id || ticket}:${norm(job.service)}`,
        kind: 'TIP',
        ticketId: ticket,
        dateMs: toEpochMs(job.timestamp_ms) || toEpochMs(job.created_at),
        plate: job.plate_number || ordMeta?.plate_number || '',
        vehicleType: detectVehicleType(
          job.vehicle_make || ordMeta?.vehicle_make,
          job.vehicle_model || ordMeta?.vehicle_model,
          job.service,
        ),
        serviceName: `Tip · ${job.service || 'Car Wash'}`,
        servicePrice: fromCents(toCents(job.price)),
        ratePercent: null,
        commissionEarned: 0,
        tipEarned: fromCents(tipCents),
      });
    }
  }

  const rows: AttendantSummaryRow[] = [...buckets.values()]
    .map((b) => {
      b.details.sort((a, z) => z.dateMs - a.dateMs);
      const totalPayCents = b.commissionCents + b.tipsCents;
      return {
        attendantId: b.attendantId,
        displayName: b.displayName,
        email: b.email,
        accountStatus: b.accountStatus,
        revenue: fromCents(b.revenueCents),
        commission: fromCents(b.commissionCents),
        tips: fromCents(b.tipsCents),
        totalPay: fromCents(totalPayCents),
        jobCount: b.tickets.size,
        pendingReviewCount: b.pendingReviewCount,
        details: b.details,
      };
    })
    .sort((a, b) => b.totalPay - a.totalPay || a.displayName.localeCompare(b.displayName));

  const totals = {
    revenue: fromCents(rows.reduce((s, r) => s + toCents(r.revenue), 0)),
    commission: fromCents(rows.reduce((s, r) => s + toCents(r.commission), 0)),
    tips: fromCents(rows.reduce((s, r) => s + toCents(r.tips), 0)),
    payVolume: fromCents(rows.reduce((s, r) => s + toCents(r.totalPay), 0)),
    staffCount: rows.length,
    jobCount: rows.reduce((s, r) => s + r.jobCount, 0),
    pendingReviewCount: rows.reduce((s, r) => s + r.pendingReviewCount, 0),
  };

  let mismatchNote: string | null = null;
  if (totals.payVolume > totals.revenue && totals.payVolume > 0) {
    mismatchNote =
      'Pay Volume exceeds Revenue for this period because some commission entries come from earlier dates or jobs not yet marked completed.';
  }

  return { rows, totals, mismatchNote };
}

export function buildCommissionsCsv(rows: AttendantSummaryRow[], periodLabel: string): string {
  const header = ['Attendant', 'Email', 'Period', 'Jobs', 'Revenue (KES)', 'Commission (KES)', 'Tips (KES)', 'Total Pay (KES)', 'Status'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((r) => [
    r.displayName,
    r.email,
    periodLabel,
    r.jobCount,
    r.revenue.toFixed(2),
    r.commission.toFixed(2),
    r.tips.toFixed(2),
    r.totalPay.toFixed(2),
    r.accountStatus,
  ]);
  return [header, ...body].map((row) => row.map(esc).join(',')).join('\n');
}
