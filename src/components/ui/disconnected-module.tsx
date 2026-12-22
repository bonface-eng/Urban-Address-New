import Link from 'next/link';
import { ArrowRight, DatabaseZap, ShieldCheck } from 'lucide-react';
import { PageHeader } from './page-header';

export function DisconnectedModulePage({
  eyebrow,
  title,
  description,
  icon,
  removedSummary,
  preservedNote = 'Existing business records are safely preserved and were not changed or removed.',
  quickLinks = [],
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: React.ElementType;
  removedSummary: string;
  preservedNote?: string;
  quickLinks?: Array<{ label: string; description: string; href: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        icon={icon}
        dark
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-primary ring-1 ring-[#FFEDD5]">
              <DatabaseZap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Module Unavailable</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{removedSummary}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-accent/40 bg-secondary p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary ring-1 ring-accent/40">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Historical Data Protected</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{preservedNote}</p>
            </div>
          </div>
        </div>
      </div>

      {quickLinks.length > 0 && (
        <div className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Available Workflows</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary">{link.label}</h3>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{link.description}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
