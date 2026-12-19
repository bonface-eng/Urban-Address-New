import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/app-shell';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  let displayName: string | null =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.display_name === 'string'
        ? user.user_metadata.display_name
        : null;
  let role: string | null = null;

  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, role')
      .eq('id', user.id)
      .maybeSingle();
    if (profile?.display_name) displayName = String(profile.display_name);
    if (profile?.role) role = String(profile.role);
  } catch {
    // Keep layout rendering smoothly with auth metadata fallback.
  }

  return (
    <AppShell email={user.email} displayName={displayName} role={role}>
      {children}
    </AppShell>
  );
}
