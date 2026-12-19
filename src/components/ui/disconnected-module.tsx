import Link from 'next/link';
import { ArrowRight, DatabaseZap, ShieldCheck } from 'lucide-react';
import { PageHeader } from './page-header';

export function DisconnectedModulePage({
  eyebrow,
  title,
  description,
  icon,
  removedSummary,
  preservedNote = 'Historical records remain intact in the authorised Supabase database. No tables or business records were deleted or modified.',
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
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#FF6A00] ring-1 ring-[#FFEDD5]">
              <DatabaseZap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900">Live Supabase Feed Removed</h2>
              <p className="mt-1.5 text-sm leading-6 text-zinc-600">{removedSummary}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#FFEDD5] bg-[#FFF9F2] p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#FF6A00] ring-1 ring-[#FED7AA]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900">Historical Data Protected</h2>
              <p className="mt-1.5 text-sm leading-6 text-zinc-600">{preservedNote}</p>
            </div>
          </div>
        </div>
      </div>

      {quickLinks.length > 0 && (
        <div className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-500">Available Workflows</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-lg hover:shadow-orange-900/5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-zinc-900 group-hover:text-[#FF6A00]">{link.label}</h3>
                  <ArrowRight className="h-4 w-4 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-[#FF6A00]" />
                </div>
                <p className="mt-1.5 text-xs leading-5 text-zinc-500">{link.description}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
