/**
 * Pure, typed Africa/Nairobi (UTC+03:00, no DST) period and station filter utilities.
 * Shared across Dashboard, Sales History, Reports, Commissions, Staff, Finance, Payroll, and POS.
 */

export const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PeriodFilter = 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'ALL_TIME';
export type StationFilter = 'ALL' | 'LOUNGE' | 'STORE' | 'CARWASH';

export const PERIOD_OPTIONS: ReadonlyArray<{ value: PeriodFilter; slug: string; label: string }> = [
  { value: 'TODAY', slug: 'today', label: 'Today' },
  { value: 'YESTERDAY', slug: 'yesterday', label: 'Yesterday' },
  { value: 'THIS_WEEK', slug: 'this-week', label: 'This Week' },
  { value: 'THIS_MONTH', slug: 'this-month', label: 'This Month' },
  { value: 'ALL_TIME', slug: 'all-time', label: 'All Time' },
];

export const STATION_OPTIONS: ReadonlyArray<{ value: StationFilter; slug: string; label: string }> = [
  { value: 'ALL', slug: 'all', label: 'All Stations' },
  { value: 'LOUNGE', slug: 'lounge', label: 'Lounge' },
  { value: 'STORE', slug: 'store', label: 'Store' },
  { value: 'CARWASH', slug: 'carwash', label: 'Car Wash' },
];

export interface PeriodBounds {
  period: PeriodFilter;
  label: string;
  /** Inclusive UTC epoch ms start, or null for ALL_TIME. */
  startMs: number | null;
  /** Inclusive UTC epoch ms end, or null for ALL_TIME. */
  endMs: number | null;
  /** Inclusive UTC ISO string start, or null for ALL_TIME. */
  startIso: string | null;
  /** Inclusive UTC ISO string end, or null for ALL_TIME. */
  endIso: string | null;
  /** YYYY-MM-DD in Africa/Nairobi, or null for ALL_TIME. */
  startDate: string | null;
  /** YYYY-MM-DD in Africa/Nairobi, or null for ALL_TIME. */
  endDate: string | null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Shifts UTC timestamp into a synthetic UTC Date whose getters represent Nairobi wall clock. */
function toNairobiWall(nowMs: number): Date {
  return new Date(nowMs + NAIROBI_OFFSET_MS);
}

/** Converts a Nairobi wall-clock calendar date (y, m 0-11, d 1-31) + time back to UTC epoch ms. */
function nairobiWallToUtcMs(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0,
): number {
  return Date.UTC(year, monthIndex, day, hour, minute, second, ms) - NAIROBI_OFFSET_MS;
}

function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function getPeriodLabel(period: PeriodFilter): string {
  return PERIOD_OPTIONS.find((o) => o.value === period)?.label ?? 'All Time';
}

export function getStationLabel(station: StationFilter): string {
  return STATION_OPTIONS.find((o) => o.value === station)?.label ?? 'All Stations';
}

export function periodToSlug(period: PeriodFilter): string {
  return PERIOD_OPTIONS.find((o) => o.value === period)?.slug ?? 'all-time';
}

export function stationToSlug(station: StationFilter): string {
  return STATION_OPTIONS.find((o) => o.value === station)?.slug ?? 'all';
}

export function parsePeriodParam(raw: string | null | undefined, fallback: PeriodFilter = 'TODAY'): PeriodFilter {
  if (!raw) return fallback;
  const clean = raw.trim().toLowerCase().replace(/_/g, '-');
  const match = PERIOD_OPTIONS.find((o) => o.slug === clean || o.value.toLowerCase().replace(/_/g, '-') === clean);
  return match ? match.value : fallback;
}

export function parseStationParam(raw: string | null | undefined, fallback: StationFilter = 'ALL'): StationFilter {
  if (!raw) return fallback;
  const clean = raw.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (clean === 'carwash') return 'CARWASH';
  if (clean === 'lounge') return 'LOUNGE';
  if (clean === 'store' || clean === 'retail' || clean === 'retailshop') return 'STORE';
  if (clean === 'all') return 'ALL';
  return fallback;
}

/** Computes exact UTC boundaries for a Nairobi calendar period. */
export function getPeriodBounds(period: PeriodFilter, nowInput: Date | number = Date.now()): PeriodBounds {
  const label = getPeriodLabel(period);
  if (period === 'ALL_TIME') {
    return { period, label, startMs: null, endMs: null, startIso: null, endIso: null, startDate: null, endDate: null };
  }

  const nowMs = typeof nowInput === 'number' ? nowInput : nowInput.getTime();
  const wall = toNairobiWall(nowMs);
  const y = wall.getUTCFullYear();
  const m = wall.getUTCMonth();
  const d = wall.getUTCDate();
  const todayStartMs = nairobiWallToUtcMs(y, m, d, 0, 0, 0, 0);
  const todayEndMs = nairobiWallToUtcMs(y, m, d, 23, 59, 59, 999);
  const todayDate = formatIsoDate(y, m, d);

  if (period === 'TODAY') {
    return {
      period,
      label,
      startMs: todayStartMs,
      endMs: todayEndMs,
      startIso: new Date(todayStartMs).toISOString(),
      endIso: new Date(todayEndMs).toISOString(),
      startDate: todayDate,
      endDate: todayDate,
    };
  }

  if (period === 'YESTERDAY') {
    const startMs = todayStartMs - DAY_MS;
    const endMs = todayStartMs - 1;
    const yWall = toNairobiWall(startMs);
    const yDate = formatIsoDate(yWall.getUTCFullYear(), yWall.getUTCMonth(), yWall.getUTCDate());
    return {
      period,
      label,
      startMs,
      endMs,
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
      startDate: yDate,
      endDate: yDate,
    };
  }

  if (period === 'THIS_WEEK') {
    // ISO week: Monday = 0 days back, Sunday = 6 days back.
    const dow = wall.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
    const daysSinceMonday = dow === 0 ? 6 : dow - 1;
    const startMs = todayStartMs - daysSinceMonday * DAY_MS;
    const startWall = toNairobiWall(startMs);
    const startDate = formatIsoDate(startWall.getUTCFullYear(), startWall.getUTCMonth(), startWall.getUTCDate());
    return {
      period,
      label,
      startMs,
      endMs: todayEndMs,
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(todayEndMs).toISOString(),
      startDate,
      endDate: todayDate,
    };
  }

  // THIS_MONTH: day 1 of current Nairobi month 00:00:00.000 through end of today 23:59:59.999
  const monthStartMs = nairobiWallToUtcMs(y, m, 1, 0, 0, 0, 0);
  const startDate = formatIsoDate(y, m, 1);
  return {
    period,
    label,
    startMs: monthStartMs,
    endMs: todayEndMs,
    startIso: new Date(monthStartMs).toISOString(),
    endIso: new Date(todayEndMs).toISOString(),
    startDate,
    endDate: todayDate,
  };
}

/** Parses a numeric epoch ms or ISO timestamp string into epoch ms (or null). */
export function toEpochMs(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  const asNum = Number(value);
  if (Number.isFinite(asNum) && asNum > 1_000_000_000) {
    return asNum < 10_000_000_000 ? asNum * 1000 : asNum;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function matchesPeriod(
  timestamp: number | string | null | undefined,
  bounds: PeriodBounds,
): boolean {
  if (bounds.period === 'ALL_TIME') return true;
  const ms = toEpochMs(timestamp);
  if (ms === null) return false;
  if (bounds.startMs !== null && ms < bounds.startMs) return false;
  if (bounds.endMs !== null && ms > bounds.endMs) return false;
  return true;
}

/** Normalizes any unit/department label to a canonical StationFilter value (or 'OTHER'). */
export function normalizeStationValue(raw: string | null | undefined): StationFilter | 'OTHER' {
  const clean = String(raw || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
  if (clean === 'LOUNGE' || clean === 'KITCHEN' || clean === 'BAR') return 'LOUNGE';
  if (clean === 'STORE' || clean === 'RETAIL' || clean === 'RETAILSHOP' || clean === 'AUTOACCESSORIES') return 'STORE';
  if (clean === 'CARWASH' || clean === 'CARPET' || clean === 'WASH') return 'CARWASH';
  return 'OTHER';
}

export function matchesStation(
  unitOrUnits: string | string[] | null | undefined,
  station: StationFilter,
): boolean {
  if (station === 'ALL') return true;
  if (!unitOrUnits) return false;
  if (Array.isArray(unitOrUnits)) {
    return unitOrUnits.some((u) => normalizeStationValue(u) === station);
  }
  return normalizeStationValue(unitOrUnits) === station;
}

/** Builds a human-readable subtitle describing the active period and station filters. */
export function formatActiveFilterSummary(period: PeriodFilter, station?: StationFilter): string {
  const parts = [getPeriodLabel(period)];
  if (station && station !== 'ALL') {
    parts.push(getStationLabel(station));
  }
  return parts.join(' · ');
}

/** Updates URLSearchParams preserving unrelated keys and omitting default values only if desired. */
export function buildFilterSearchParams(
  current: URLSearchParams | string,
  next: { period?: PeriodFilter; station?: StationFilter },
): string {
  const params = new URLSearchParams(typeof current === 'string' ? current : current.toString());
  if (next.period) params.set('period', periodToSlug(next.period));
  if (next.station) params.set('station', stationToSlug(next.station));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
