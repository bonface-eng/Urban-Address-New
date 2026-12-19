'use client';

import { useCallback, useEffect, useState } from 'react';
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

  const [period, setPeriodState] = useState<PeriodFilter>(defaultPeriod);
  const [station, setStationState] = useState<StationFilter>(defaultStation);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setPeriodState(parsePeriodParam(params.get('period'), defaultPeriod));
    setStationState(parseStationParam(params.get('station'), defaultStation));
    setHydrated(true);
  }, [defaultPeriod, defaultStation]);

  const replaceUrl = useCallback((next: { period?: PeriodFilter; station?: StationFilter }) => {
    if (typeof window === 'undefined') return;
    const qs = buildFilterSearchParams(window.location.search, next);
    const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, []);

  const setPeriod = useCallback(
    (nextPeriod: PeriodFilter) => {
      setPeriodState(nextPeriod);
      replaceUrl({ period: nextPeriod });
    },
    [replaceUrl],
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
