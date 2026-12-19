/**
 * Pure typed merge helpers for Supabase Realtime postgres_changes events.
 * Zero external dependencies — tested with node:test.
 */

export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE';

export interface RealtimeChangePayload<T> {
  eventType: RealtimeEventType;
  new?: Partial<T> | null;
  old?: Partial<T> | null;
}

/**
 * Merges a Realtime INSERT, UPDATE, or DELETE event into an array keyed by `idKey`
 * without full reloads or duplicates. Optionally sorts the resulting array.
 */
export function mergeRealtimeRow<T extends Record<string, unknown>>(
  rows: readonly T[],
  payload: RealtimeChangePayload<T>,
  options: {
    idKey?: keyof T & string;
    prependOnInsert?: boolean;
    sortFn?: (a: T, b: T) => number;
  } = {},
): T[] {
  const idKey = (options.idKey ?? 'id') as keyof T & string;
  const eventType = payload.eventType;

  if (eventType === 'DELETE') {
    const oldId = payload.old?.[idKey];
    if (oldId === undefined || oldId === null) return [...rows];
    return rows.filter((row) => String(row[idKey]) !== String(oldId));
  }

  const nextRow = payload.new as T | null | undefined;
  if (!nextRow) return [...rows];
  const nextId = nextRow[idKey];
  if (nextId === undefined || nextId === null) return [...rows];

  const existingIdx = rows.findIndex((row) => String(row[idKey]) === String(nextId));
  let result: T[];

  if (existingIdx >= 0) {
    result = rows.map((row, idx) =>
      idx === existingIdx ? ({ ...row, ...nextRow } as T) : row,
    );
  } else if (eventType === 'INSERT' || eventType === 'UPDATE') {
    result = options.prependOnInsert ? [nextRow, ...rows] : [...rows, nextRow];
  } else {
    result = [...rows];
  }

  if (options.sortFn) {
    result = [...result].sort(options.sortFn);
  }
  return result;
}
