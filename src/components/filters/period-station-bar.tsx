'use client';

import { useEffect } from 'react';
import { useAdminPeriodAccess } from '@/lib/use-admin-period-access';
import {
  PERIOD_OPTIONS,
  STATION_OPTIONS,
  type PeriodFilter,
  type StationFilter,
} from '@/lib/period-filters';

interface PeriodStationBarProps {
  period: PeriodFilter;
  periodOptions?: ReadonlyArray<{ value: PeriodFilter; label: string }>;
  onPeriodChange: (period: PeriodFilter) => void;
  station?: StationFilter;
  onStationChange?: (station: StationFilter) => void;
  showStation?: boolean;
  /** Solid active pill colour: brand orange (default) or charcoal. */
  accent?: 'orange' | 'charcoal';
  /** Optional compact mode for dialogs/drawers (e.g. POS recent sales). */
  compact?: boolean;
}

export function PeriodStationBar({
  period,
  periodOptions,
  onPeriodChange,
  station = 'ALL',
  onStationChange,
  showStation = true,
  accent = 'orange',
  compact = false,
}: PeriodStationBarProps) {
  const { isAdmin, resolved } = useAdminPeriodAccess();
  const visiblePeriodOptions = periodOptions ?? (isAdmin ? PERIOD_OPTIONS : PERIOD_OPTIONS.filter((option) => option.value === 'TODAY'));

  useEffect(() => {
    if (resolved && !isAdmin && period !== 'TODAY') onPeriodChange('TODAY');
  }, [resolved, isAdmin, period, onPeriodChange]);

  const activeClass =
    accent === 'charcoal'
      ? 'bg-zinc-900 text-white shadow-sm'
      : 'bg-[#FF6A00] text-white shadow-sm';
  const idleClass = 'bg-white text-zinc-700 hover:bg-[#FFF7ED] hover:text-[#C2410C]';

  return (
    <div
      className={
        compact
          ? 'flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between'
          : 'flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between'
      }
    >
      {/* Mobile dropdowns (<640px) */}
      <div className={`grid gap-2 sm:hidden ${showStation && onStationChange ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Period
          <select
            aria-label="Filter by period"
            value={period}
            onChange={(e) => onPeriodChange(e.target.value as PeriodFilter)}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 outline-none focus-visible:border-[#FF6A00] focus-visible:ring-2 focus-visible:ring-[#FF6A00]/30"
          >
            {visiblePeriodOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {showStation && onStationChange && (
          <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            Station
            <select
              aria-label="Filter by station"
              value={station}
              onChange={(e) => onStationChange(e.target.value as StationFilter)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 outline-none focus-visible:border-[#FF6A00] focus-visible:ring-2 focus-visible:ring-[#FF6A00]/30"
            >
              {STATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Desktop/tablet segmented pills (>=640px) */}
      <div
        role="group"
        aria-label="Filter by period"
        className="hidden flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-[#FAF9F7] p-1 sm:inline-flex"
      >
        {visiblePeriodOptions.map((opt) => {
          const active = period === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onPeriodChange(opt.value)}
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] focus-visible:ring-offset-1 ${
                active ? activeClass : idleClass
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {showStation && onStationChange && (
        <div
          role="group"
          aria-label="Filter by station"
          className="hidden flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-[#FAF9F7] p-1 sm:inline-flex"
        >
          {STATION_OPTIONS.map((opt) => {
            const active = station === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onStationChange(opt.value)}
                className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] focus-visible:ring-offset-1 ${
                  active ? 'bg-zinc-900 text-white shadow-sm' : idleClass
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
