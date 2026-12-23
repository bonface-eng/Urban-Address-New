'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminPeriodAccess } from '@/lib/use-admin-period-access';
import {
  buildFilterSearchParams,
  parsePeriodParam,
  parseStationParam,
  type PeriodFilter,
  type StationFilter,
} from '@/lib/period-filters';

interface Options {
  defaultPeriod?: PeriodFilter;
  defaultStation?: StationFilter;
}

/**
 * Syncs period & station filter state with URL query parameters (?period=...&station=...)
 * without requiring Next.js <Suspense> boundaries around every page.
 */
export function usePeriodStationParams(options: Options = {}) {
  const defaultPeriod = options.defaultPeriod ?? 'TODAY';
  const defaultStation = options.defaultStation ?? 'ALL';
  const { isAdmin, resolved: roleResolved } = useAdminPeriodAccess();

  const [period, setPeriodState] = useState<PeriodFilter>(defaultPeriod);
  const [station, setStationState] = useState<StationFilter>(defaultStation);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !roleResolved) return;
    const params = new URLSearchParams(window.location.search);
    const requestedPeriod = parsePeriodParam(params.get('period'), defaultPeriod);
    const effectivePeriod = isAdmin ? requestedPeriod : 'TODAY';
    setPeriodState(effectivePeriod);
    if (!isAdmin && requestedPeriod !== 'TODAY') {
      const qs = buildFilterSearchParams(window.location.search, { period: 'TODAY' });
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs}${window.location.hash}`);
    }
    setStationState(parseStationParam(params.get('station'), defaultStation));
    setHydrated(true);
  }, [defaultPeriod, defaultStation, isAdmin, roleResolved]);

  const replaceUrl = useCallback((next: { period?: PeriodFilter; station?: StationFilter }) => {
    if (typeof window === 'undefined') return;
    const qs = buildFilterSearchParams(window.location.search, next);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, []);

  const setPeriod = useCallback(
    (nextPeriod: PeriodFilter) => {
      const allowedPeriod = isAdmin ? nextPeriod : 'TODAY';
      setPeriodState(allowedPeriod);
      replaceUrl({ period: allowedPeriod });
    },
    [replaceUrl, isAdmin],
  );

  const setStation = useCallback(
    (nextStation: StationFilter) => {
      setStationState(nextStation);
      replaceUrl({ station: nextStation });
    },
    [replaceUrl],
  );

  return { period, station, setPeriod, setStation, hydrated };
}
