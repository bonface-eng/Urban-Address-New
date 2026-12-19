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
  /** Kept for API compatibility; renders soft orange-white accent surface matching varbanautoflex.com. */
  dark?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-5 shadow-sm transition',
        dark
          ? 'border-[#FFEDD5] bg-gradient-to-r from-[#FFF9F2] via-white to-white text-zinc-900 border-t-[3px] border-t-[#FF6A00]'
          : 'border-zinc-200/80 bg-white text-zinc-900'
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF6A00] text-white shadow-[0_10px_24px_-10px_rgba(255,106,0,0.65)]">
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF6A00]">
              {eyebrow}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-zinc-600">
              {description}
            </p>
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Accent stat card styled with soft orange-white surface (varbanautoflex.com palette). */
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
    <div
      className={cn(
        'rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5',
        accent
          ? 'border-[#FED7AA] bg-[#FFF9F2]'
          : 'border-[#FFEDD5] bg-white'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C2410C]">{label}</p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-[#FF6A00]' : 'text-zinc-900')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-zinc-600">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-[#FF6A00] text-white shadow-sm shadow-orange-200' : 'bg-[#FFF7ED] text-[#FF6A00] ring-1 ring-[#FFEDD5]')}>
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
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-[#FF6A00]' : 'text-zinc-900')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-zinc-500">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-[#FFF7ED] text-[#FF6A00] ring-1 ring-[#FFEDD5]' : 'bg-[#FAF9F7] text-[#FF6A00] ring-1 ring-zinc-200/80')}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
