'use client';

import { useEffect, useRef, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { RealtimeChangePayload } from './realtime-merge';

export type RealtimeStatus = 'connecting' | 'live' | 'reconnecting';

interface UseRealtimeTableOptions<T> {
  /** Postgres table name inside `public` schema. */
  table: string;
  /** Optional Supabase Realtime filter string, e.g. `id=eq.abc`. */
  filter?: string;
  /** Called for each INSERT / UPDATE / DELETE event. */
  onChange?: (payload: RealtimeChangePayload<T>) => void;
  /** Called on reconnect, tab focus, and 60s fallback poll when socket drops. */
  onRefetch?: () => void;
  /** Set false to temporarily disable subscription. */
  enabled?: boolean;
  /** Optional unique channel suffix to avoid collisions across components. */
  channelKey?: string;
}

/**
 * Shared typed Supabase Realtime hook using ONLY the existing browser client.
 * - Subscribes once per table/filter per mount and cleans up cleanly on unmount.
 * - Refetches on reconnect, on tab focus/visibility, and every 60s when not live.
 */
export function useRealtimeTable<T extends Record<string, unknown>>(
  options: UseRealtimeTableOptions<T>,
): { status: RealtimeStatus } {
  const { table, filter, onChange, onRefetch, enabled = true, channelKey } = options;
  const [status, setStatus] = useState<RealtimeStatus>('connecting');

  const onChangeRef = useRef(onChange);
  const onRefetchRef = useRef(onRefetch);
  const wasDisconnectedRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onRefetchRef.current = onRefetch;
  }, [onRefetch]);

  useEffect(() => {
    if (!enabled) return;
    const supabase = getSupabaseBrowserClient();
    const unique = `${table}:${filter || 'all'}:${channelKey || Math.random().toString(36).slice(2, 8)}`;

    const channel = supabase.channel(`uax-rt:${unique}`);
    const config: {
      event: '*';
      schema: 'public';
      table: string;
      filter?: string;
    } = {
      event: '*',
      schema: 'public',
      table,
      ...(filter ? { filter } : {}),
    };

    channel.on(
      'postgres_changes',
      config,
      (payload: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: Record<string, unknown>; old: Record<string, unknown> }) => {
        onChangeRef.current?.({
          eventType: payload.eventType,
          new: payload.new as Partial<T>,
          old: payload.old as Partial<T>,
        });
      },
    );

    channel.subscribe((state: string) => {
      if (state === 'SUBSCRIBED') {
        setStatus('live');
        if (wasDisconnectedRef.current) {
          wasDisconnectedRef.current = false;
          onRefetchRef.current?.();
        }
      } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT' || state === 'CLOSED') {
        wasDisconnectedRef.current = true;
        setStatus('reconnecting');
      }
    });

    // Refetch on tab focus / visibility return
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        onRefetchRef.current?.();
      }
    };
    const handleOnline = () => {
      onRefetchRef.current?.();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    // 60-second safety refetch while socket is not live
    const poll = setInterval(() => {
      if (wasDisconnectedRef.current && document.visibilityState === 'visible') {
        onRefetchRef.current?.();
      }
    }, 60_000);

    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      void supabase.removeChannel(channel);
    };
  }, [table, filter, enabled, channelKey]);

  return { status };
}
