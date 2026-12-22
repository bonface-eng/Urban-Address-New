import { redirect } from 'next/navigation';
import { getServerVerifiedUser } from '@/lib/server-permissions';
import {
  buildResolvedPermissionsMap,
  getFirstAllowedRoute,
  isAccountActive,
} from '@/lib/permissions';
import { AppShell } from '@/components/layout/app-shell';
import { NoAccessView } from '@/components/auth/no-access-view';
import { MESSAGES } from '@/lib/messages';
import { IdleShiftGuard } from '@/components/auth/idle-shift-guard';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const verified = await getServerVerifiedUser();
  if (!verified) redirect('/login');

  const active = isAccountActive(verified.subject);
  const safeHref = getFirstAllowedRoute(verified.subject, verified.roleMatrix);
  const permissions = buildResolvedPermissionsMap(verified.subject, verified.roleMatrix);

  if (!active || !safeHref) {
    const approval = String(verified.subject.approvalStatus || '').toLowerCase();
    const message =
      approval === 'pending'
        ? MESSAGES.pendingApproval
        : verified.subject.disabled || String(verified.subject.status || '').toLowerCase() === 'suspended'
          ? MESSAGES.declinedAccount
          : MESSAGES.noAccountAccess;
    return (
      <div className="min-h-screen bg-[#FAF9F7]">
        <NoAccessView title="No Access Yet" message={message} safeHref={null} />
      </div>
    );
  }

  return (
    <AppShell
      userId={verified.id}
      email={verified.email}
      displayName={verified.displayName}
      role={verified.subject.role}
      isSuperAdmin={Boolean(verified.subject.isSuperAdmin)}
      assignedUnits={verified.subject.assignedUnits ? [...verified.subject.assignedUnits] : []}
      initialPermissions={permissions}
    >
      <IdleShiftGuard />
      {children}
    </AppShell>
  );
}
