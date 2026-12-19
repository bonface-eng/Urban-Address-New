'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, LogOut, ChevronLeft, ChevronRight, UserCog } from 'lucide-react';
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

  const settingsActive = pathname === '/settings' || pathname.startsWith('/settings/');

  const NavLinks = ({ onNavigate, isMobile = false }: { onNavigate?: () => void; isMobile?: boolean }) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const items = NAV_ITEMS.filter((i) => i.group === group);
        return (
          <section key={group} className="space-y-1">
            {(!collapsed || isMobile) && (
              <h2 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                {group}
              </h2>
            )}
            {items.map((item) => {
              const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={cn(
                    'relative flex min-h-[42px] w-full items-center rounded-xl py-2 text-[13px] font-medium transition-all',
                    collapsed && !isMobile ? 'justify-center px-2' : 'gap-3 px-3',
                    active
                      ? 'bg-[#FF6A00] text-white shadow-[0_8px_18px_-8px_rgba(255,106,0,0.65)]'
                      : 'text-zinc-700 hover:bg-[#FFF7ED] hover:text-[#C2410C]'
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-zinc-400')} />
                  {(!collapsed || isMobile) && <span className="min-w-0 truncate">{item.label}</span>}
                </Link>
              );
            })}
          </section>
        );
      })}
    </nav>
  );

  const AccountFooter = ({ onNavigate, isMobile = false }: { onNavigate?: () => void; isMobile?: boolean }) => (
    <div className="shrink-0 space-y-1.5 border-t border-[#FFEDD5] bg-[#FFF9F2]/60 p-3">
      {(!collapsed || isMobile) && email && (
        <p className="mb-2 truncate px-2 text-[11px] font-medium text-zinc-500">{email}</p>
      )}
      <button
        type="button"
        onClick={signOut}
        title={collapsed && !isMobile ? 'Sign out' : undefined}
        className={cn(
          'flex min-h-[40px] w-full items-center rounded-xl text-[13px] font-medium text-zinc-700 transition hover:bg-white hover:text-[#C2410C]',
          collapsed && !isMobile ? 'justify-center px-2' : 'gap-3 px-3'
        )}
      >
        <LogOut className="h-4 w-4 shrink-0 text-zinc-400" />
        {(!collapsed || isMobile) && <span>Sign out</span>}
      </button>

      {/* Phase 9: Profile Settings navigation item immediately below Sign Out */}
      <Link
        href="/settings"
        onClick={onNavigate}
        title={collapsed && !isMobile ? 'Profile Settings' : undefined}
        className={cn(
          'flex min-h-[40px] w-full items-center rounded-xl text-[13px] font-medium transition',
          collapsed && !isMobile ? 'justify-center px-2' : 'gap-3 px-3',
          settingsActive
            ? 'bg-[#FF6A00] text-white shadow-[0_8px_18px_-8px_rgba(255,106,0,0.65)]'
            : 'text-zinc-700 hover:bg-white hover:text-[#C2410C]'
        )}
      >
        <UserCog className={cn('h-4 w-4 shrink-0', settingsActive ? 'text-white' : 'text-[#FF6A00]')} />
        {(!collapsed || isMobile) && <span>Profile Settings</span>}
      </Link>

      {(!collapsed || isMobile) && (
        <p className="pt-2 text-center text-[8px] font-black uppercase tracking-[0.35em] text-[#FF6A00]/60">
          Urban Address
        </p>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9F7]">
      {/* Desktop crisp white sidebar with orange accents */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-zinc-200/80 bg-white text-zinc-900 shadow-sm transition-[width] duration-200 md:flex',
          collapsed ? 'w-[76px]' : 'w-[256px]'
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-zinc-100 px-4',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2">
              <Image
                src="/assets/logo.png"
                alt="Urban Auto Express"
                width={124}
                height={36}
                className="h-8 w-auto object-contain"
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-[#FFF7ED] hover:text-[#FF6A00]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
        <NavLinks />
        <AccountFooter />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-[280px] flex-col border-r border-zinc-200/80 bg-white text-zinc-900 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-4">
              <Image src="/assets/logo.png" alt="Urban Auto Express" width={114} height={34} className="h-8 w-auto object-contain" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-[#FFF7ED] hover:text-[#FF6A00]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks onNavigate={() => setMobileOpen(false)} isMobile />
            <AccountFooter onNavigate={() => setMobileOpen(false)} isMobile />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200/80 bg-white/95 px-4 backdrop-blur-md md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-700 hover:bg-[#FFF7ED] hover:text-[#FF6A00] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden">
              <Image src="/assets/logo.png" alt="Urban Auto Express" width={100} height={32} className="h-7 w-auto object-contain" />
            </div>
            <div className="hidden md:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF6A00]">Urban Auto Express</p>
              <p className="text-sm font-bold text-zinc-900">Business Operations Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-zinc-500 sm:block">{email}</span>
            <Link
              href="/settings"
              title="Profile Settings"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF7ED] text-xs font-bold text-[#FF6A00] ring-1 ring-[#FED7AA] transition hover:bg-[#FF6A00] hover:text-white"
            >
              {(email || 'U').slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>
        <main id="app-main-content" className="flex-1 p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
        <footer className="border-t-[3px] border-[#FF6A00] bg-[#F8F6F2] px-4 py-3 text-center text-[11px] text-zinc-500 md:px-6">
          <span className="font-semibold text-zinc-800">Urban Auto Express</span> · Business Operations Platform
        </footer>
      </div>
    </div>
  );
}
