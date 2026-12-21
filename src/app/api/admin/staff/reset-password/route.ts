import { NextRequest, NextResponse } from 'next/server';
import { requireAdminCaller } from '@/lib/server-admin-guard';
import { MESSAGES } from '@/lib/messages';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminCaller();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const { supabase, caller } = auth;

    const body = (await request.json().catch(() => null)) as { email?: string; id?: string } | null;
    const email = String(body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    const origin = request.headers.get('origin') || undefined;
    const redirectTo = origin ? `${origin}/login` : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      console.error('[STAFF_PW_RESET_ERR]', error.message);
      return NextResponse.json({ error: "We couldn't send the password reset email right now. Please try again." }, { status: 500 });
    }

    await supabase.from('admin_action_log').insert({
      actor_id: caller.id,
      actor_email: caller.email,
      action: 'STAFF_PASSWORD_RESET_EMAIL',
      target_type: 'profiles',
      target_id: body?.id || email,
      snapshot: { target_email: email, actor_role: caller.role },
    });

    return NextResponse.json({ ok: true, message: MESSAGES.passwordResetSent });
  } catch (err) {
    console.error('[STAFF_PW_RESET_UNEXPECTED]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: MESSAGES.generic }, { status: 500 });
  }
}
