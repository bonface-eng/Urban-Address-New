import Link from 'next/link';
import { ShieldOff } from 'lucide-react';

interface Props {
  title?: string;
  message?: string;
  safeHref?: string | null;
}

export function NoAccessView({
  title = 'Access Restricted',
  message = "You don't have access to this page. Ask an administrator if you need it.",
  safeHref = '/dashboard',
}: Props) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-accent/40 bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/40 bg-accent/20 text-primary">
          <ShieldOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{message}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {safeHref && (
            <Link
              href={safeHref}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary/90"
            >
              Go to Allowed Page
            </Link>
          )}
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-5 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-background"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
