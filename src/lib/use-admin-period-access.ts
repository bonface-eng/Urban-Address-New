'use client';

import { useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isFullAdmin } from '@/lib/permissions';

/** Active ADMIN, SUPER_ADMIN and MANAGER profiles receive historical period-filter access. */
export function useAdminPeriodAccess() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    let active = true;
    const resolve = async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) return;
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('role,is_super_admin,status,approval_status,disabled')
          .eq('id', user.id)
          .maybeSingle();
        if (error || !profile || !active) return;
        setIsAdmin(isFullAdmin({
          role: profile.role,
          isSuperAdmin: Boolean(profile.is_super_admin),
          status: profile.status,
          approvalStatus: profile.approval_status,
          disabled: Boolean(profile.disabled),
        }));
      } catch (error) {
        console.warn('[PERIOD_FILTER_ACCESS]', error);
      } finally {
        if (active) setResolved(true);
      }
    };
    void resolve();
    return () => { active = false; };
  }, []);

  return { isAdmin, resolved };
}
