import { Check, LockKeyhole, Minus } from 'lucide-react';
import {
  APP_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  FEATURE_KEYS,
  FEATURE_METADATA,
  canAccess,
} from '@/lib/permissions';
import { getServerVerifiedUser } from '@/lib/server-permissions';
import { NoAccessView } from '@/components/auth/no-access-view';
import { PageHeader } from '@/components/ui/page-header';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  SUPERVISOR: 'Supervisor',
  CASHIER: 'Cashier',
  CASHIER_CARWASH: 'Car Wash Cashier',
  STOREKEEPER: 'Storekeeper',
  ATTENDANT: 'Attendant',
  KITCHEN: 'Kitchen',
};

export default async function RolesAndAccessPage() {
  const verified = await getServerVerifiedUser();
  if (!verified || !canAccess(verified.subject, 'settings_admin', verified.roleMatrix)) {
    return <NoAccessView />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration · Read-Only"
        title="Roles and Access"
        description="Default access by role (deny by default). Editing is disabled in this release."
        icon={LockKeyhole}
        dark
      />

      <div className="rounded-2xl border border-accent/40 bg-secondary px-5 py-3.5 text-xs text-primary">
        <strong>Default access by role:</strong> Every account starts with no access unless its role grants a feature below.
        Suspended, pending, rejected, and unknown roles have zero access. Administrators always retain full access.
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-xs">
            <thead>
              <tr className="border-b border-border bg-background text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="sticky left-0 z-10 min-w-[220px] bg-background px-5 py-3.5">Feature</th>
                {APP_ROLES.map((role) => (
                  <th key={role} className="px-3 py-3.5 text-center whitespace-nowrap">
                    {ROLE_LABELS[role] || role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURE_KEYS.map((key) => {
                const meta = FEATURE_METADATA[key];
                return (
                  <tr key={key} className="border-b border-border last:border-0 hover:bg-secondary/50">
                    <td className="sticky left-0 z-10 bg-card px-5 py-3">
                      <p className="font-bold text-foreground">{meta.label}</p>
                      <p className="text-[11px] text-muted-foreground">{meta.description}</p>
                    </td>
                    {APP_ROLES.map((role) => {
                      const allowed =
                        verified.roleMatrix?.[role]?.[key] ??
                        DEFAULT_ROLE_PERMISSIONS[role][key];
                      return (
                        <td key={role} className="px-3 py-3 text-center">
                          {allowed ? (
                            <span
                              title={`${ROLE_LABELS[role]}: Allowed`}
                              aria-label={`${ROLE_LABELS[role]} allowed`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                            </span>
                          ) : (
                            <span
                              title={`${ROLE_LABELS[role]}: Denied`}
                              aria-label={`${ROLE_LABELS[role]} denied`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
