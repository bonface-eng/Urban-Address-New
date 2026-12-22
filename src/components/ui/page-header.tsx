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
  /** Renders a soft cream accent surface consistent with the premium palette. */
  dark?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-5 shadow-sm transition',
        dark
          ? 'border-border bg-secondary text-foreground border-t-[3px] border-t-primary'
          : 'border-border bg-card text-foreground'
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_10px_24px_-10px_hsla(20,100%,50%,0.55)]">
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
              {eyebrow}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {description ? (
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Premium accent stat card on a soft cream surface. */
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
        'rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5',
        accent
          ? 'border-accent bg-accent/10 hover:border-accent/60 hover:bg-accent/20'
          : 'border-border bg-secondary hover:border-accent'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            {label}
          </p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-primary' : 'text-foreground')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/30' : 'bg-accent/20 text-primary ring-1 ring-accent/30')}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

/** Light stat card on a card surface. */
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
    <div className={cn(
      'rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/50',
      accent ? 'border-accent bg-accent/5' : 'border-border bg-card'
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </p>
          <p className={cn('mt-2 truncate text-2xl font-bold tracking-tight tabular-nums', accent ? 'text-primary' : 'text-foreground')}>
            {value}
          </p>
          {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent ? 'bg-accent/20 text-primary ring-1 ring-accent/30' : 'bg-muted text-primary ring-1 ring-border')}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
