import * as React from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  dark = false,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: React.ElementType;
  dark?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-5 shadow-sm transition',
        dark
          ? 'border-zinc-800 bg-zinc-950 text-white shadow-black/15'
          : 'border-zinc-200 bg-white text-zinc-900'
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF7000] text-white shadow-[0_10px_24px_-10px_rgba(255,112,0,0.75)]">
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className={cn('text-[10px] font-bold uppercase tracking-[0.18em]', dark ? 'text-orange-400' : 'text-[#FF7000]')}>
              {eyebrow}
            </p>
            <h1 className={cn('mt-1 text-2xl font-bold tracking-tight', dark ? 'text-white' : 'text-zinc-900')}>
              {title}
            </h1>
            <p className={cn('mt-1 max-w-2xl text-sm', dark ? 'text-zinc-400' : 'text-zinc-500')}>
              {description}
            </p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function DarkStatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-white shadow-sm transition hover:border-[#FF7000]/60">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">{label}</p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-[#FF7000]' : 'text-white')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-zinc-400">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-[#FF7000]/20 text-[#FF7000]' : 'bg-zinc-900 text-zinc-300 ring-1 ring-zinc-800')}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export function LightStatCard({
  icon: Icon,
  label,
  value,
  sub,
  accent = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FF7000]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-[#FF7000]' : 'text-zinc-900')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-zinc-500">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-orange-50 text-[#FF7000]' : 'bg-zinc-100 text-zinc-600')}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
