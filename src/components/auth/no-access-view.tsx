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
      <div className="w-full max-w-md rounded-2xl border border-[#FFEDD5] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] text-[#FF6A00]">
          <ShieldOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-zinc-900">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">{message}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {safeHref && (
            <Link
              href={safeHref}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#FF6A00] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#EA580C]"
            >
              Go to Allowed Page
            </Link>
          )}
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-zinc-700 hover:bg-[#FAF9F7]"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
