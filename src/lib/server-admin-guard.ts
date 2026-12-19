import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ADMIN_STAFF_ROLES } from '@/lib/feature-access';
import { MESSAGES } from '@/lib/messages';

export interface VerifiedAdminCaller {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isSuperAdmin: boolean;
}

/**
 * Verifies the signed-in user session and admin/manager role on the server
 * using ONLY the existing SSR Supabase client under RLS. Never uses a service-role key.
 */
export async function requireAdminCaller(): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>; caller: VerifiedAdminCaller }
  | { ok: false; status: number; error: string }
> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    return { ok: false, status: 401, error: MESSAGES.signInRequired };
  }

  const { data: me, error: meErr } = await supabase
    .from('profiles')
    .select('id, email, display_name, role, is_super_admin, status, disabled')
    .eq('id', user.id)
    .maybeSingle();

  if (meErr || !me) {
    return { ok: false, status: 403, error: MESSAGES.cantChangePermission };
  }

  const blocked =
    me.disabled === true ||
    ['suspended', 'deactivated', 'deleted'].includes(String(me.status || '').toLowerCase());
  if (blocked) {
    return { ok: false, status: 403, error: MESSAGES.declinedAccount };
  }

  const role = String(me.role || '').toUpperCase();
  const isSuperAdmin = Boolean(me.is_super_admin) || role === 'SUPER_ADMIN';
  if (!isSuperAdmin && !ADMIN_STAFF_ROLES.has(role)) {
    return { ok: false, status: 403, error: MESSAGES.cantChangePermission };
  }

  return {
    ok: true,
    supabase,
    caller: {
      id: String(me.id),
      email: String(me.email || user.email || ''),
      displayName: String(me.display_name || user.email || 'Admin'),
      role,
      isSuperAdmin,
    },
  };
}
