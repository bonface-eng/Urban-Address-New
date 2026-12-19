import { requirePermission } from '@/lib/server-permissions';
import type { FeatureKey } from '@/lib/permissions';

export interface VerifiedAdminCaller {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isSuperAdmin: boolean;
}

/**
 * Verifies the signed-in user session and feature permission on the server
 * using ONLY the existing SSR Supabase client under RLS. Never uses a service-role key.
 */
export async function requireAdminCaller(feature: FeatureKey = 'staff_manage'): Promise<
  | { ok: true; supabase: Extract<Awaited<ReturnType<typeof requirePermission>>, { ok: true }>['supabase']; caller: VerifiedAdminCaller }
  | { ok: false; status: number; error: string }
> {
  const res = await requirePermission(feature);
  if (!res.ok) return res;
  const role = String(res.caller.subject.role || '').toUpperCase();
  return {
    ok: true,
    supabase: res.supabase,
    caller: {
      id: res.caller.id,
      email: res.caller.email,
      displayName: res.caller.displayName,
      role,
      isSuperAdmin: Boolean(res.caller.subject.isSuperAdmin) || role === 'SUPER_ADMIN',
    },
  };
}
