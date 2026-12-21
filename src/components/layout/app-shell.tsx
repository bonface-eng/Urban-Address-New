'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, ChevronLeft, LogOut, UserCog } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { friendlyError, MESSAGES } from '@/lib/messages';
import { useRealtimeTable } from '@/lib/use-realtime-table';
import { useInputCapabilities } from '@/lib/use-input-capabilities';
import { LivePermissionsProvider } from '@/components/permissions/live-permissions-provider';
import { NoAccessView } from '@/components/auth/no-access-view';
import { ConnectionIndicator } from './connection-indicator';
import { NAV_GROUPS, NAV_ITEMS, type NavItem } from './nav';

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || '').trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}.toUpperCase();
    return source.slice(0, 2).toUpperCase();
  }
  return (email || 'U').slice(0, 1).toUpperCase();
}

function canSeeNavItem(item: NavItem, perms: Record<FeatureKey, boolean>): boolean {
  if (item.feature === 'commissions_any') {
    return Boolean(perms.commissions_all || perms.commissions_own);
  }
  return Boolean(perms[item.feature]);
}

export function AppShell({
  children,
  userId,
  email,
  displayName,
  role,
  isSuperAdmin = false,
  assignedUnits = [],
  initialPermissions,
}: {
  children: React.ReactNode;
  userId: string;
  email?: string | null;
  displayName?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean;
  assignedUnits?: string[];
  initialPermissions: Record<FeatureKey, boolean>;
}) {
  const pathname = usePathname();
  const router = useRouter();

  // Live subject & permissions (updated immediately via Supabase Realtime when admin changes role/status)
  const [liveSubject, setLiveSubject] = useState<PermissionSubject>({
    role,
    isSuperAdmin,
    status: 'active',
    approvalStatus: 'approved',
    disabled: false,
    assignedUnits,
  });
  const [liveDisplayName, setLiveDisplayName] = useState<string | null | undefined>(displayName);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const permissions = useMemo<Record<FeatureKey, boolean>>(() => {
    if (
      liveSubject.role === role &&
      Boolean(liveSubject.isSuperAdmin) === isSuperAdmin &&
      liveSubject.disabled !== true &&
      (liveSubject.status || 'active') === 'active' &&
      JSON.stringify(liveSubject.assignedUnits || []) === JSON.stringify(assignedUnits)
    ) {
      return initialPermissions;
    }
    return buildResolvedPermissionsMap(liveSubject);
  }, [liveSubject, role, isSuperAdmin, assignedUnits, initialPermissions]);

  // Subscribe to own profile row for live role / status updates
  const { status: realtimeStatus } = useRealtimeTable<{
    id: string;
    role: string | null;
    is_super_admin: boolean | null;
    status: string | null;
    approval_status: string | null;
    disabled: boolean | null;
    assigned_units: string[] | null;
    display_name: string | null;
  }>({
    table: 'profiles',
    filter: userId ? `id=eq.${userId}` : undefined,
    enabled: Boolean(userId),
    channelKey: `self-perm-${userId}`,
    onChange: (payload) => {
      if (payload.eventType === 'DELETE' || !payload.new) return;
      const next = payload.new;
      const nextSubject: PermissionSubject = {
        role: next.role ?? liveSubject.role,
        isSuperAdmin: next.is_super_admin ?? liveSubject.isSuperAdmin,
        status: next.status ?? liveSubject.status,
        approvalStatus: next.approval_status ?? liveSubject.approvalStatus,
        disabled: Boolean(next.disabled),
        assignedUnits: Array.isArray(next.assigned_units) ? next.assigned_units : liveSubject.assignedUnits,
      };
      if (next.display_name) setLiveDisplayName(next.display_name);
      setLiveSubject(nextSubject);

      // Suspended / rejected / deactivated -> graceful sign out
      if (!isAccountActive(nextSubject)) {
        setLiveNotice(MESSAGES.declinedAccount);
        const supabase = getSupabaseBrowserClient();
        void supabase.auth.signOut().finally(() => {
          router.push('/login');
          router.refresh();
        });
        return;
      }

      // If current page is no longer allowed, redirect gracefully
      if (!canAccessRoute(nextSubject, pathname)) {
        const safe = getFirstAllowedRoute(nextSubject);
        setLiveNotice('Your access was updated. Redirecting to an allowed page.');
        if (safe) router.push(safe);
      } else {
        setLiveNotice('Your permissions were updated.');
        setTimeout(() => setLiveNotice(null), 4000);
      }
    },
  });

  // Capability-based input detection (no user-agent sniffing; SSR-safe)
  const caps = useInputCapabilities();

  // Simple click-to-toggle state for the sidebar
  // - pinnedExpanded = true : expanded (showing full navigation labels)
  // - pinnedExpanded = false : collapsed (showing icons only)
  const [pinnedExpanded, setPinnedExpanded] = useState(false);

  // Profile menu state
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileContainerRef = useRef<HTMLDivElement | null>(null);
  const menuItemRefs = useRef<Array<HTMLElement | null>>([]);

  function getInitials(name?: string | null, email?: string | null): string {
    const source = (name || '').trim();
    if (source) {
      const parts = source.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}.toUpperCase();
      return source.slice(0, 2).toUpperCase();
    }
    return (email || 'U').slice(0, 1).toUpperCase();
  }

  function canSeeNavItem(item: NavItem, perms: Record<FeatureKey, boolean>): boolean {
    if (item.feature === 'commissions_any') {
      return Boolean(perms.commissions_all || perms.commissions_own);
    }
    return Boolean(perms[item.feature]);
  }

  // Close menus on route change
  useEffect(() => {
    setProfileOpen(false);
    setPinnedExpanded(false);
  }, [pathname]);

  // Profile menu: outside click + Escape
  useEffect(() => {
    if (!profileOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (profileContainerRef.current && !profileContainerRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => menuItemRefs.current[0]?.focus());
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  function onMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const items = menuItemRefs.current.filter((el): el is HTMLElement => Boolean(el));
    if (items.length === 0) return;
    const currentIndex = items.findIndex((el) => el === document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setProfileOpen(false);
      router.push('/login');
      router.refresh();
    } catch (err) {
      setSignOutError(friendlyError(err, "We couldn't sign you out. Please try again.", 'SIGN_OUT'));
      setSigningOut(false);
    }
  }

  const canOpenCurrentRoute = useMemo(
    () => canAccessRoute(liveSubject, pathname),
    [liveSubject, pathname],
  );
  const safeHref = useMemo(() => getFirstAllowedRoute(liveSubject), [liveSubject]);

  const initials = getInitials(liveDisplayName, email);
  const formattedRole = liveSubject.role ? liveSubject.role.replace(/_/g, ' ') : null;

  // Compute visible nav items based on permissions
  const visibleItems = useMemo(
    () => NAV_ITEMS.filter((item) => canSeeNavItem(item, permissions)),
    [permissions],
  );

  // Render nav list item
  const renderNavItem = (item: NavItem, expanded: boolean) => {
    const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-label={expanded ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
        title={expanded ? item.label : undefined}
        className="flex min-w-0 items-center gap-2 rounded-lg border-l-2 text-[13px] font-medium text-zinc-600 hover:bg-[#FAF9F7] hover:text-zinc-900 transition-colors motion-reduce:transition-none"
      >
        <Icon
          className="h-5 w-5 shrink-0 transition-colors motion-reduce:transition-none"
          aria-hidden="true"
        />
        <span
          className="min-w-0 flex-1 overflow-hidden truncate"
        >
          {item.label}
        </span>
      </Link>
    );
  };

  // Render nav list
  const renderNavList = (expanded: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-2 py-3">
      {NAV_GROUPS.map((group) => {
        const items = visibleItems.filter((i) => i.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="space-y-1">
            {/* Group heading shown only in expanded state */}
            {expanded && (
              <h2 className="mb-1.5 truncate px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                {group}
              </h2>
            )}
            {items.map((item) => renderNavItem(item, expanded))}
          </section>
        );
      })}
    </nav>
  );

  return (
    <LivePermissionsProvider userId={userId} subject={liveSubject} permissions={permissions}>
      <div className="flex min-h-[100dvh] bg-[#FAF9F7]">

        {/* No dimmed backdrop - we're not using animated expansion */}

        {/* Sidebar rail - click toggle only, no hover expansion */}
        <aside
          id="app-sidebar-rail"
          aria-label="Navigation menu"
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex h-[100dvh] flex-col border-r border-zinc-200/80 bg-white text-zinc-900',
            // Simple click-toggled width
            pinnedExpanded ? 'w-[224px]' : 'w-[60px]',
          )}
        >
          <div
            className={cn(
              'flex h-16 shrink-0 items-center border-b border-zinc-100',
              pinnedExpanded ? 'justify-between px-2.5' : 'justify-center px-1',
            )}
          >
            {/* App logo/brand - always visible */}
            <Link
              href={safeHref || '/dashboard'}
              onClick={() => setPinnedExpanded(false)}
              aria-label="Urban Auto Express Dashboard"
              className="flex min-w-0 items-center gap-2 overflow-hidden"
            >
              {pinnedExpanded ? (
                <img
                  src="/assets/logo.png"
                  alt="Urban Auto Express"
                  width={116}
                  height={32}
                  className="h-7 w-auto shrink-0 object-contain"
                />
              ) : (
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6A00] text-xs font-black text-white"
                >
                  U
                </span>
              )}
            </Link>

            {/* Simple click-to-toggle chevron */}
            <button
              type="button"
              onClick={() => setPinnedExpanded((prev) => !prev)}
              aria-label={pinnedExpanded ? 'Collapse menu' : 'Expand menu'}
              aria-expanded={pinnedExpanded}
              aria-controls="app-sidebar-rail"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF7ED] text-zinc-600 hover:bg-[#FFF7ED] hover:text-[#FF6A00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00]"
            >
              {pinnedExpanded ? (
                <ChevronLeft
                  className="h-5 w-5"
                  aria-hidden="true"
                />
              ) : (
                <ChevronRight
                  className="h-5 w-5"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          {/* Navigation list - always rendered, visibility toggled by expanded state */}
          {renderNavList(pinnedExpanded)}
        </aside>

        {/* Main content area - adjusts based on sidebar width */}
        <div className="flex min-w-0 flex-1 flex-col pl-[60px]">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200/80 bg-white px-3 sm:px-5 md:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <Image src="/assets/logo.png" alt="Urban Auto Express" width={104} height={32} className="h-7 w-auto object-contain" />
              </div>
              <div className="hidden lg:block">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF6A00]">Urban Auto Express</p>
                <p className="text-sm font-bold text-zinc-900">Business Operations Platform</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <ConnectionIndicator status={realtimeStatus} />
              {/* Top-right Profile Dropdown Menu */}
              <div ref={profileContainerRef} className="relative flex items-center gap-2">
                {liveDisplayName || email ? (
                  <span className="hidden max-w-[180px] truncate text-xs font-medium text-zinc-600 sm:block">
                    {liveDisplayName || email}
                  </span>
                ) : null}

                <button
                  ref={profileButtonRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label="Open account menu"
                  onClick={() => {
                    setSignOutError(null);
                    setProfileOpen((prev) => !prev);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF7ED] text-xs font-bold text-[#FF6A00] ring-1 ring-[#FED7AA] transition hover:bg-[#FF6A00] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6A00] focus-visible:ring-offset-2"
                >
                  {initials}
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    onKeyDown={onMenuKeyDown}
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-[264px] max-w-[calc(100vw-4.5rem)] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/10"
                  >
                    <div className="border-b border-[#FFEDD5] bg-[#FFF9F2] p-3.5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF6A00] text-xs font-bold text-white">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          {liveDisplayName && (
                            <p className="truncate text-sm font-bold text-zinc-900" title={liveDisplayName}>
                              {liveDisplayName}
                            </p>
                          )}
                          {email && (
                            <p className="truncate text-xs text-zinc-600" title={email}>
                              {email}
                            </p>
                          )}
                          {formattedRole && (
                            <span className="mt-1.5 inline-flex rounded-full border border-[#FED7AA] bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C2410C]">
                              {formattedRole}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-1.5">
                      <Link
                        ref={(el) => { menuItemRefs.current[0] = el; }}
                        href="/settings"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-zinc-700 transition hover:bg-[#FFF7ED] hover:text-[#C2410C] focus-visible:bg-[#FFF7ED] focus-visible:text-[#C2410C] focus-visible:outline-none"
                      >
                        <UserCog className="h-4 w-4 shrink-0 text-[#FF6A00]" aria-hidden="true" />
                        <span>Profile Settings</span>
                      </Link>

                      <button
                        ref={(el) => { menuItemRefs.current[1] = el; }}
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={handleSignOut}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-zinc-700 transition hover:bg-red-50 hover:text-red-700 focus-visible:bg-red-50 focus-visible:text-red-700 focus-visible:outline-none disabled:opacity-60"
                      >
                        <LogOut className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                        <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                      </button>
                    </div>
                  )
                  : null}
                </div>
              </div>
            </div>
          </header>

          {liveNotice && (
            <div role="status" className="border-b border-[#FED7AA] bg-[#FFF7ED] px-4 py-2 text-center text-xs font-medium text-[#C2410C]">
              {liveNotice}
            </div>
          )}

          <main id="app-main-content" className="flex-1 p-3 sm:p-4 md:p-6 3xl:px-8 4xl:px-10">
            <div className="w-full">
              {canOpenCurrentRoute ? children : <NoAccessView safeHref={safeHref} />}
            </div>
          </main>

          <footer className="border-t-[3px] border-[#FF6A00] bg-[#F8F6F2] px-4 py-3 text-center text-[11px] text-zinc-500 md:px-6">
            <span className="font-semibold text-zinc-800">Urban Auto Express</span> · Business Operations Platform
          </footer>
        </div>
      </div>
    </LivePermissionsProvider>
  );
}