import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  canAccess,
  isAccountActive,
  type FeatureKey,
  type PermissionSubject,
  type RolePermissionsTable,
} from '@/lib/permissions';
import { MESSAGES } from '@/lib/messages';

export interface ServerVerifiedUser {
  id: string;
  email: string;
  displayName: string;
  subject: PermissionSubject;
  roleMatrix: RolePermissionsTable | null;
}

/**
 * Loads the optional `role_permissions` table from Supabase.
 * Degrades cleanly to `null` (falling back to src/lib/permissions.ts defaults)
 * if the table has not been created yet.
 */
async function loadOptionalRoleMatrix(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<RolePermissionsTable | null> {
  try {
    const { data, error } = await supabase
      .from('role_permissions')
      .select('role, feature, allowed')
      .limit(1000);
    if (error || !data) return null;
    const matrix: RolePermissionsTable = {};
    for (const row of data as Array<{ role: string; feature: string; allowed: boolean }>) {
      const r = String(row.role || '').toUpperCase();
      const f = String(row.feature || '') as FeatureKey;
      if (!r || !f) continue;
      matrix[r] = matrix[r] || {};
      matrix[r]![f] = Boolean(row.allowed);
    }
    return matrix;
  } catch {
    return null;
  }
}

export async function getServerVerifiedUser(): Promise<ServerVerifiedUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, display_name, role, is_super_admin, status, approval_status, disabled, assigned_units')
    .eq('id', user.id)
    .maybeSingle();

  const roleMatrix = await loadOptionalRoleMatrix(supabase);

  const displayName =
    (profile?.display_name && String(profile.display_name)) ||
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    (typeof user.user_metadata?.display_name === 'string' && user.user_metadata.display_name) ||
    user.email ||
    'Team Member';

  const subject: PermissionSubject = profile
    ? {
        role: profile.role,
        isSuperAdmin: Boolean(profile.is_super_admin),
        status: profile.status,
        approvalStatus: profile.approval_status,
        disabled: Boolean(profile.disabled),
        assignedUnits: Array.isArray(profile.assigned_units) ? profile.assigned_units : [],
      }
    : { role: null, status: 'pending', approvalStatus: 'pending', disabled: false, assignedUnits: [] };

  return {
    id: String(profile?.id || user.id),
    email: String(profile?.email || user.email || ''),
    displayName,
    subject,
    roleMatrix,
  };
}

export async function requirePermission(feature: FeatureKey): Promise<
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
      caller: ServerVerifiedUser;
    }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createSupabaseServerClient();
  const caller = await getServerVerifiedUser();
  if (!caller) {
    return { ok: false, status: 401, error: MESSAGES.signInRequired };
  }
  if (!isAccountActive(caller.subject)) {
    const ap = String(caller.subject.approvalStatus || '').toLowerCase();
    return {
      ok: false,
      status: 403,
      error: ap === 'pending' ? MESSAGES.pendingApproval : MESSAGES.declinedAccount,
    };
  }
  if (!canAccess(caller.subject, feature, caller.roleMatrix)) {
    return { ok: false, status: 403, error: "You don't have permission to do this." };
  }
  return { ok: true, supabase, caller };
}
