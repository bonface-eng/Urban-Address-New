'use client';

import type { RealtimeStatus } from '@/lib/use-realtime-table';

export function ConnectionIndicator({ status }: { status: RealtimeStatus }) {
  const isLive = status === 'live';
  const label = isLive ? 'Live' : status === 'connecting' ? 'Connecting' : 'Reconnecting...';

  return (
    <span
      role="status"
      aria-live="polite"
      title={isLive ? 'Updates sync automatically across screens.' : 'Connection lost. Trying to reconnect...'}
      className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold ${
        isLive
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          isLive ? 'bg-emerald-500' : 'animate-pulse bg-[#FF6A00]'
        }`}
        aria-hidden="true"
      />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}
