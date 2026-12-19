'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { NAV_GROUPS, NAV_ITEMS } from './nav';

export function AppShell({ children, email }: { children: React.ReactNode; email?: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const items = NAV_ITEMS.filter((i) => i.group === group);
        return (
          <section key={group} className="space-y-1.5">
            {!collapsed && <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">{group}</h2>}
            {items.map((item) => {
              const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} onClick={onNavigate} title={collapsed ? item.label : undefined}
                  className={cn('relative flex min-h-11 w-full items-center rounded-md py-2.5 text-[13px] font-medium transition-colors',
                    collapsed ? 'justify-center px-2' : 'gap-3 px-3',
                    active ? 'bg-primary/10 text-primary' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900')}>
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-zinc-400')} />
                  {!collapsed && <span className="min-w-0 truncate">{item.label}</span>}
                </Link>
              );
            })}
          </section>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#f7f8fa]">
      {/* Desktop sidebar */}
      <aside className={cn('hidden md:flex h-screen sticky top-0 shrink-0 flex-col border-r border-zinc-200 bg-white transition-[width] duration-200', collapsed ? 'w-[72px]' : 'w-[248px]')}>
        <div className={cn('flex h-16 shrink-0 items-center border-b border-zinc-100 px-4', collapsed ? 'justify-center' : 'justify-between')}>
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <Image src="/assets/logo.png" alt="Urban Auto Express" width={120} height={40} className="h-9 w-auto object-contain" />
            </div>
          )}
          <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-primary">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
        <NavLinks />
        <div className="shrink-0 border-t border-zinc-100 p-3">
          {!collapsed && email && <p className="mb-2 truncate px-2 text-[11px] text-zinc-500">{email}</p>}
          <button onClick={signOut} className={cn('flex min-h-10 w-full items-center rounded-md text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900', collapsed ? 'justify-center px-2' : 'gap-3 px-3')}>
            <LogOut className="h-4 w-4 shrink-0 text-zinc-400" />
            {!collapsed && <span>Sign out</span>}
          </button>
          <p className="mt-3 text-center text-[7px] font-black uppercase tracking-[0.35em] text-zinc-300">Urban Address</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-[280px] flex-col border-r border-zinc-200 bg-white">
            <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-4">
              <Image src="/assets/logo.png" alt="Urban Auto Express" width={120} height={40} className="h-9 w-auto object-contain" />
              <button onClick={() => setMobileOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"><X className="h-5 w-5" /></button>
            </div>
            <NavLinks onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-zinc-100 p-3">
              {email && <p className="mb-2 truncate px-2 text-[11px] text-zinc-500">{email}</p>}
              <button onClick={signOut} className="flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100">
                <LogOut className="h-4 w-4 text-zinc-400" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 md:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden"><Image src="/assets/logo.png" alt="Urban Auto Express" width={100} height={36} className="h-8 w-auto object-contain" /></div>
            <div className="hidden md:block">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Urban Auto Express</p>
              <p className="text-sm font-semibold text-zinc-800">Business Operations</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-zinc-500 sm:block">{email}</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {(email || 'U').slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <main id="app-main-content" className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
